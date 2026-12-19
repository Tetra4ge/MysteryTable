"""Squad room state and autonomous Dineout MCP yield-matching endpoints."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status

from core.config import settings
from core.security import require_verified_student
from core.supabase_admin import get_supabase_admin
from mcp_client import SwiggyMcpConnector
from models.schemas import (
    BlurredZone,
    CancelDineCashResponse,
    LockPassRequest,
    LockPassResponse,
    MaskedMatchView,
    MatchRequest,
    ReRollResponse,
    SquadMemberOut,
    SquadStateOut,
    StudentProfileOut,
)
from services.clue_masker import build_signed_qr_payload, decrypt_venue_payload
from services.yield_matcher import (
    NoEligibleVenuesError,
    YieldMatchResult,
    compute_dietary_split,
    compute_leading_vibe,
    is_yield_day,
    run_yield_match,
)

logger = logging.getLogger("mysterytable.routers.squads")

router = APIRouter(prefix="/api/squads", tags=["squads"])


def _http_error(status_code: int, code: str, message: str, **extra: Any) -> HTTPException:
    error_body: dict[str, Any] = {"code": code, "message": message}
    if extra:
        error_body.update(extra)
    return HTTPException(status_code=status_code, detail={"error": error_body})


async def broadcast_room_event(room_code: str, event: str, payload: dict[str, Any]) -> None:
    """Send a best-effort Supabase Realtime HTTP broadcast to room:{room_code}."""
    if not settings.is_supabase_configured:
        return

    endpoint = f"{settings.SUPABASE_URL.rstrip('/')}/realtime/v1/api/broadcast"
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY.strip(),
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY.strip()}",
        "Content-Type": "application/json",
    }
    body = {
        "messages": [
            {
                "topic": f"room:{room_code.upper()}",
                "event": event,
                "payload": payload,
            }
        ]
    }
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            await client.post(endpoint, headers=headers, json=body)
    except Exception as exc:
        logger.debug("Realtime broadcast skipped for room=%s event=%s: %s", room_code, event, exc)


def _extract_display_name(member_row: dict[str, Any]) -> str:
    profile = member_row.get("student_profiles")
    if isinstance(profile, dict) and profile.get("display_name"):
        return str(profile["display_name"])
    if isinstance(profile, list) and profile and isinstance(profile[0], dict):
        name = profile[0].get("display_name")
        if name:
            return str(name)
    return "Campus Student"


def _load_room_bundle_sync(
    room_code: str,
) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any] | None] | None:
    normalized = room_code.strip().upper()
    admin = get_supabase_admin()

    room_res = (
        admin.table("squad_rooms")
        .select("*")
        .eq("room_code", normalized)
        .limit(1)
        .execute()
    )
    room_rows = room_res.data or []
    if not room_rows or not isinstance(room_rows[0], dict):
        return None
    room = room_rows[0]
    room_id = str(room["id"])

    members_res = (
        admin.table("squad_members")
        .select(
            "id, room_id, user_id, dietary_pref, vibe_vote, payment_status, "
            "paid_amount_inr, paid_at, created_at, student_profiles(display_name)"
        )
        .eq("room_id", room_id)
        .order("created_at", desc=False)
        .execute()
    )
    members = [row for row in (members_res.data or []) if isinstance(row, dict)]

    match_res = (
        admin.table("mystery_matches")
        .select("*")
        .eq("room_id", room_id)
        .limit(1)
        .execute()
    )
    match_rows = match_res.data or []
    match_row = match_rows[0] if match_rows and isinstance(match_rows[0], dict) else None

    return room, members, match_row


def _save_match_result_sync(
    room_id: str,
    result: YieldMatchResult,
    budget_tier_inr: int,
) -> dict[str, Any]:
    admin = get_supabase_admin()

    public_clues_blob: dict[str, Any] = {
        "clues": result.public_clues,
        "cuisine_tags": result.masked_view.cuisine_tags,
        "estimated_retail_value_inr": result.masked_view.estimated_retail_value_inr,
        "budget_tier_inr": budget_tier_inr,
    }

    match_res = (
        admin.table("mystery_matches")
        .upsert(
            {
                "room_id": room_id,
                "mystery_token": result.mystery_token,
                "matched_venue_id": result.matched_venue_id,
                "encrypted_venue_payload": result.encrypted_venue_payload,
                "public_clues": public_clues_blob,
                "blurred_zone": result.blurred_zone.model_dump(),
                "reveal_at": result.reveal_at.isoformat(),
                "is_revealed": False,
            },
            on_conflict="room_id",
        )
        .execute()
    )

    admin.table("squad_rooms").update({"status": "YIELD_MATCHED"}).eq("id", room_id).execute()

    saved_rows = match_res.data or []
    if saved_rows and isinstance(saved_rows[0], dict):
        return saved_rows[0]
    return {
        "room_id": room_id,
        "mystery_token": result.mystery_token,
        "public_clues": public_clues_blob,
        "blurred_zone": result.blurred_zone.model_dump(),
        "reveal_at": result.reveal_at.isoformat(),
        "is_revealed": False,
    }


def _save_budget_tier_sync(room_id: str, budget_tier_inr: int) -> None:
    admin = get_supabase_admin()
    admin.table("squad_rooms").update({"budget_tier_inr": budget_tier_inr}).eq("id", room_id).execute()


def _commit_resize_sync(
    room_id: str, unpaid_member_ids: list[str], squad_size: int, qr_signature: str
) -> None:
    admin = get_supabase_admin()
    admin.table("squad_members").delete().in_("id", unpaid_member_ids).execute()
    admin.table("mystery_matches").update({"qr_signature": qr_signature}).eq("room_id", room_id).execute()
    admin.table("squad_rooms").update(
        {"squad_size": squad_size, "status": "MYSTERY_LOCKED", "hold_expires_at": None}
    ).eq("id", room_id).eq("status", "PAYMENT_HOLD").execute()


def _parse_clues_payload(raw_clues: Any, budget_tier_inr: int) -> tuple[list[str], list[str], int]:
    if isinstance(raw_clues, dict):
        clues = [str(c) for c in (raw_clues.get("clues") or [])]
        tags = [str(t) for t in (raw_clues.get("cuisine_tags") or [])]
        est_val = raw_clues.get("estimated_retail_value_inr")
        retail = int(est_val) if isinstance(est_val, (int, float)) else budget_tier_inr * 2
        return clues, tags, retail
    if isinstance(raw_clues, list):
        return [str(c) for c in raw_clues], [], budget_tier_inr * 2
    return [], [], budget_tier_inr * 2


def _build_squad_state(
    room: dict[str, Any],
    members: list[dict[str, Any]],
    match_row: dict[str, Any] | None,
) -> SquadStateOut:
    veg_count, non_veg_count = compute_dietary_split(members)
    leading_vibe = compute_leading_vibe(
        members=members,
        host_id=str(room["host_id"]),
        default_vibe=str(room.get("vibe_tag") or "Chill Aesthetic Cafe"),
    )
    budget_tier = int(room["budget_tier_inr"])

    member_views: list[SquadMemberOut] = []
    for row in members:
        pref_raw = str(row.get("dietary_pref") or "VEG").upper()
        pay_raw = str(row.get("payment_status") or "PENDING").upper()
        paid_amt = row.get("paid_amount_inr")
        member_views.append(
            SquadMemberOut(
                id=str(row["id"]),
                room_id=str(row["room_id"]),
                user_id=str(row["user_id"]),
                display_name=_extract_display_name(row),
                dietary_pref="NON_VEG" if pref_raw == "NON_VEG" else "VEG",
                vibe_vote=str(row["vibe_vote"]) if row.get("vibe_vote") else None,
                payment_status=(
                    "PAID"
                    if pay_raw == "PAID"
                    else "REFUNDED"
                    if pay_raw == "REFUNDED"
                    else "PENDING"
                ),
                paid_amount_inr=int(paid_amt) if isinstance(paid_amt, (int, float)) else 0,
                paid_at=str(row["paid_at"]) if row.get("paid_at") else None,
            )
        )

    masked_view: MaskedMatchView | None = None
    revealed_pass: dict[str, Any] | None = None

    if match_row is not None:
        is_revealed = bool(match_row.get("is_revealed", False))
        clues, cuisine_tags, est_retail = _parse_clues_payload(
            match_row.get("public_clues"),
            budget_tier_inr=budget_tier,
        )
        zone_raw = match_row.get("blurred_zone")
        blurred_zone = (
            BlurredZone.model_validate(zone_raw)
            if isinstance(zone_raw, dict)
            else BlurredZone(
                anchor_lat=float(room["campus_lat"]),
                anchor_lng=float(room["campus_lng"]),
                radius_meters=950,
            )
        )

        masked_view = MaskedMatchView(
            mystery_token=str(match_row["mystery_token"]),
            is_revealed=is_revealed,
            reveal_at=str(match_row["reveal_at"]),
            clues=clues,
            cuisine_tags=cuisine_tags,
            estimated_retail_value_inr=est_retail,
            blurred_zone=blurred_zone,
        )

        # Strictly decrypt venue identity ONLY once is_revealed is True (Phase 6 T-45)
        if is_revealed and isinstance(match_row.get("encrypted_venue_payload"), str):
            secret_venue = decrypt_venue_payload(match_row["encrypted_venue_payload"])
            qr_payload, qr_sig = build_signed_qr_payload(
                room_code=str(room["room_code"]),
                pax_count=max(1, len(members)),
                veg_count=veg_count,
                non_veg_count=non_veg_count,
                budget_tier_inr=budget_tier,
            )
            revealed_pass = {
                "mystery_token": str(match_row["mystery_token"]),
                "venue": {
                    "venue_id": secret_venue.get("venue_id"),
                    "name": secret_venue.get("name"),
                    "rating": secret_venue.get("rating"),
                    "address": secret_venue.get("address"),
                    "locality": secret_venue.get("locality"),
                    "lat": secret_venue.get("lat"),
                    "lng": secret_venue.get("lng"),
                    "distance_km": secret_venue.get("distance_km"),
                },
                "veg_count": veg_count,
                "non_veg_count": non_veg_count,
                "veg_combo_items": secret_venue.get("veg_combo_items", []),
                "non_veg_combo_items": secret_venue.get("non_veg_combo_items", []),
                "estimated_retail_value_inr": secret_venue.get(
                    "estimated_retail_value_inr", est_retail
                ),
                "paid_per_head_inr": budget_tier,
                "qr_payload": qr_payload,
                "qr_signature": match_row.get("qr_signature") or qr_sig,
                "paired_scenes_event": match_row.get("scenes_event_payload"),
            }

    return SquadStateOut(
        room_id=str(room["id"]),
        room_code=str(room["room_code"]),
        host_id=str(room["host_id"]),
        status=str(room["status"]),
        campus_id=str(room["campus_id"]),
        squad_size=int(room["squad_size"]),
        budget_tier_inr=budget_tier,
        vibe_tag=str(room["vibe_tag"]),
        leading_vibe=leading_vibe,
        slot_time=str(room["slot_time"]),
        hold_expires_at=str(room["hold_expires_at"]) if room.get("hold_expires_at") else None,
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        members=member_views,
        mystery_match=masked_view,
        revealed_pass=revealed_pass,
        server_time=datetime.now(timezone.utc).isoformat(),
    )


def _parse_iso_utc(raw_value: Any) -> datetime | None:
    if not raw_value:
        return None
    if isinstance(raw_value, datetime):
        return raw_value.replace(tzinfo=timezone.utc) if raw_value.tzinfo is None else raw_value.astimezone(timezone.utc)
    text = str(raw_value).strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _expire_hold_sync(room_id: str) -> None:
    admin = get_supabase_admin()
    admin.table("squad_members").update(
        {"payment_status": "REFUNDED", "paid_amount_inr": 0, "paid_at": None}
    ).eq("room_id", room_id).execute()
    admin.table("mystery_matches").delete().eq("room_id", room_id).execute()
    admin.table("squad_rooms").update(
        {"status": "LOBBY_OPEN", "hold_expires_at": None}
    ).eq("id", room_id).execute()


async def enforce_hold_expiry_if_needed(
    room: dict[str, Any],
    members: list[dict[str, Any]],
    match_row: dict[str, Any] | None,
) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any] | None, bool]:
    """Reset an expired PAYMENT_HOLD back to LOBBY_OPEN and refund pending shares."""
    if str(room.get("status")) != "PAYMENT_HOLD":
        return room, members, match_row, False

    hold_expires_at = _parse_iso_utc(room.get("hold_expires_at"))
    if hold_expires_at is None or datetime.now(timezone.utc) <= hold_expires_at:
        return room, members, match_row, False

    room_id = str(room["id"])
    await asyncio.to_thread(_expire_hold_sync, room_id)

    updated_room = dict(room)
    updated_room["status"] = "LOBBY_OPEN"
    updated_room["hold_expires_at"] = None

    updated_members = [
        {**m, "payment_status": "REFUNDED", "paid_amount_inr": 0, "paid_at": None}
        for m in members
    ]

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="ROOM_UPDATED",
        payload={"room_code": str(room["room_code"]), "status": "LOBBY_OPEN", "reason": "HOLD_EXPIRED"},
    )
    return updated_room, updated_members, None, True


def _mark_member_paid_sync(
    room_id: str,
    member_id: str,
    paid_amount_inr: int,
    now_iso: str,
) -> list[dict[str, Any]]:
    """Record one share, then return the roster as it stands after that write."""
    admin = get_supabase_admin()
    admin.table("squad_members").update(
        {
            "payment_status": "PAID",
            "paid_amount_inr": paid_amount_inr,
            "paid_at": now_iso,
        }
    ).eq("id", member_id).execute()

    res = (
        admin.table("squad_members")
        .select("id, dietary_pref, payment_status")
        .eq("room_id", room_id)
        .execute()
    )
    return [row for row in (res.data or []) if isinstance(row, dict)]


def _advance_payment_state_sync(
    room_id: str,
    new_room_status: str,
    hold_expires_at: str | None,
    qr_signature: str | None,
) -> str:
    """Move the room forward only if it is still collecting payments; return its status."""
    admin = get_supabase_admin()
    if qr_signature is not None:
        admin.table("mystery_matches").update({"qr_signature": qr_signature}).eq("room_id", room_id).execute()

    # A slower request must not push a locked or cancelled room back into a hold.
    updated = (
        admin.table("squad_rooms")
        .update({"status": new_room_status, "hold_expires_at": hold_expires_at})
        .eq("id", room_id)
        .in_("status", ["YIELD_MATCHED", "PAYMENT_HOLD"])
        .execute()
    )
    if updated.data:
        return new_room_status

    current = admin.table("squad_rooms").select("status").eq("id", room_id).limit(1).execute()
    return str(current.data[0]["status"])


def _get_student_reroll_state_sync(user_id: str) -> tuple[int, str]:
    admin = get_supabase_admin()
    res = (
        admin.table("student_profiles")
        .select("monthly_rerolls_remaining, reroll_month_key")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )
    rows = res.data or []
    if not rows or not isinstance(rows[0], dict):
        return 0, ""
    row = rows[0]
    return int(row.get("monthly_rerolls_remaining") or 0), str(row.get("reroll_month_key") or "")


def _reset_monthly_reroll_sync(user_id: str, month_key: str) -> None:
    admin = get_supabase_admin()
    admin.table("student_profiles").update(
        {"monthly_rerolls_remaining": 1, "reroll_month_key": month_key}
    ).eq("id", user_id).execute()


def _commit_reroll_sync(
    room_id: str,
    user_id: str,
    tokens_remaining: int,
    month_key: str,
    excluded_venue_ids: list[str],
    result: YieldMatchResult,
    budget_tier_inr: int,
    qr_signature: str | None,
) -> dict[str, Any]:
    admin = get_supabase_admin()
    admin.table("student_profiles").update(
        {"monthly_rerolls_remaining": tokens_remaining, "reroll_month_key": month_key}
    ).eq("id", user_id).execute()

    admin.table("squad_rooms").update(
        {"excluded_venue_ids": excluded_venue_ids}
    ).eq("id", room_id).execute()

    public_clues_blob: dict[str, Any] = {
        "clues": result.public_clues,
        "cuisine_tags": result.masked_view.cuisine_tags,
        "estimated_retail_value_inr": result.masked_view.estimated_retail_value_inr,
        "budget_tier_inr": budget_tier_inr,
    }

    update_payload: dict[str, Any] = {
        "mystery_token": result.mystery_token,
        "matched_venue_id": result.matched_venue_id,
        "encrypted_venue_payload": result.encrypted_venue_payload,
        "public_clues": public_clues_blob,
        "blurred_zone": result.blurred_zone.model_dump(),
        "reveal_at": result.reveal_at.isoformat(),
        "is_revealed": False,
    }
    if qr_signature is not None:
        update_payload["qr_signature"] = qr_signature

    match_res = (
        admin.table("mystery_matches")
        .update(update_payload)
        .eq("room_id", room_id)
        .execute()
    )
    saved_rows = match_res.data or []
    if saved_rows and isinstance(saved_rows[0], dict):
        return saved_rows[0]
    return {"room_id": room_id, **update_payload}


def _commit_cancel_dinecash_sync(
    room_id: str,
    members: list[dict[str, Any]],
    caller_user_id: str,
) -> tuple[int, int]:
    admin = get_supabase_admin()
    caller_credited = 0
    caller_new_balance = 0

    for member in members:
        if str(member.get("payment_status")).upper() != "PAID":
            continue
        paid_amt = int(member.get("paid_amount_inr") or 0)
        credit = round(paid_amt * 0.90)
        uid = str(member["user_id"])

        prof_res = (
            admin.table("student_profiles")
            .select("dinecash_balance_inr")
            .eq("id", uid)
            .limit(1)
            .execute()
        )
        prof_rows = prof_res.data or []
        curr_bal = int(prof_rows[0].get("dinecash_balance_inr") or 0) if prof_rows else 0
        next_bal = curr_bal + credit

        admin.table("student_profiles").update(
            {"dinecash_balance_inr": next_bal}
        ).eq("id", uid).execute()
        admin.table("squad_members").update(
            {"payment_status": "REFUNDED"}
        ).eq("id", str(member["id"])).execute()

        if uid == caller_user_id:
            caller_credited = credit
            caller_new_balance = next_bal

    if caller_credited == 0:
        prof_res = (
            admin.table("student_profiles")
            .select("dinecash_balance_inr")
            .eq("id", caller_user_id)
            .limit(1)
            .execute()
        )
        prof_rows = prof_res.data or []
        caller_new_balance = int(prof_rows[0].get("dinecash_balance_inr") or 0) if prof_rows else 0

    admin.table("squad_rooms").update(
        {"status": "CANCELLED_DINECASH", "hold_expires_at": None}
    ).eq("id", room_id).execute()

    return caller_credited, caller_new_balance


@router.get("/{room_code}", response_model=SquadStateOut)
async def get_squad_state(
    room_code: str,
    student: StudentProfileOut = Depends(require_verified_student),
) -> SquadStateOut:
    """Return authoritative zero-spoiler squad state for a joined member."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    is_member = str(room["host_id"]) == student.id or any(
        str(m.get("user_id") or "") == student.id for m in members
    )
    if not is_member:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can view this room.",
        )

    room, members, match_row, _expired = await enforce_hold_expiry_if_needed(room, members, match_row)
    return _build_squad_state(room, members, match_row)


@router.post("/{room_code}/match", response_model=SquadStateOut)
async def match_squad_table(
    room_code: str,
    request: Request,
    payload: MatchRequest | None = None,
    student: StudentProfileOut = Depends(require_verified_student),
) -> SquadStateOut:
    """Host-only endpoint running Dineout MCP yield matching and sealing mystery_token."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, _existing_match = bundle

    if str(room["host_id"]) != student.id:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "ONLY_HOST_CAN_MATCH",
            "Only the squad host can trigger AI yield matching.",
        )

    if str(room["status"]) != "LOBBY_OPEN":
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "INVALID_ROOM_STATE",
            f"Room must be LOBBY_OPEN to match (current status: {room['status']}).",
        )

    if len(members) < 2:
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "MIN_SQUAD_SIZE_REQUIRED",
            "At least 2 verified friends must join the room before matching.",
        )

    slot_time = _parse_iso_utc(room.get("slot_time"))
    if (
        not settings.ENABLE_DEMO_CONTROLS
        and slot_time is not None
        and not is_yield_day(slot_time, include_friday=settings.MATCH_ON_FRIDAY)
    ):
        last_day = "Friday" if settings.MATCH_ON_FRIDAY else "Thursday"
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "OUTSIDE_YIELD_DAYS",
            f"Mystery Tables run Monday to {last_day}. Create a room for one of those days.",
        )

    retry = payload or MatchRequest()
    upgrade = retry.upgrade_tier_inr
    if upgrade is not None and upgrade > int(room["budget_tier_inr"]):
        room = {**room, "budget_tier_inr": upgrade}

    connector: SwiggyMcpConnector = (
        getattr(request.app.state, "swiggy_mcp", None) or SwiggyMcpConnector(settings)
    )

    try:
        match_result = await run_yield_match(
            connector=connector, room=room, members=members, radius_km=retry.radius_km
        )
    except NoEligibleVenuesError as exc:
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "NO_ELIGIBLE_VENUES",
            exc.message,
            suggestions=exc.suggestions,
        )

    saved_match = await asyncio.to_thread(
        _save_match_result_sync,
        str(room["id"]),
        match_result,
        int(room["budget_tier_inr"]),
    )

    if upgrade is not None and int(room["budget_tier_inr"]) == upgrade:
        await asyncio.to_thread(_save_budget_tier_sync, str(room["id"]), upgrade)

    updated_room = dict(room)
    updated_room["status"] = "YIELD_MATCHED"

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="MATCH_READY",
        payload={
            "room_code": str(room["room_code"]),
            "mystery_token": match_result.mystery_token,
            "status": "YIELD_MATCHED",
        },
    )

    return _build_squad_state(updated_room, members, saved_match)


@router.post("/{room_code}/lock-pass", response_model=LockPassResponse)
async def lock_squad_pass(
    room_code: str,
    payload: LockPassRequest | None = None,
    student: StudentProfileOut = Depends(require_verified_student),
) -> LockPassResponse:
    """Lock the authenticated squad member's prepaid per-head share."""
    _ = payload or LockPassRequest()
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    caller_member = next((m for m in members if str(m.get("user_id") or "") == student.id), None)
    if caller_member is None:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can lock a pass share.",
        )

    room, members, match_row, hold_expired = await enforce_hold_expiry_if_needed(
        room, members, match_row
    )
    if hold_expired:
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "HOLD_EXPIRED",
            "15-minute payment hold expired and pending shares were refunded. Re-match to continue.",
        )

    room_status = str(room["status"])
    if room_status not in ("YIELD_MATCHED", "PAYMENT_HOLD", "MYSTERY_LOCKED"):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "INVALID_ROOM_STATE",
            f"Room cannot accept pass payments in state {room_status}.",
        )

    total_members = max(1, len(members))
    budget_tier = int(room["budget_tier_inr"])

    if str(caller_member.get("payment_status")).upper() == "PAID":
        paid_count = sum(1 for m in members if str(m.get("payment_status")).upper() == "PAID")
        return LockPassResponse(
            room_code=str(room["room_code"]),
            status=room_status,
            paid_count=paid_count,
            total_members=total_members,
            hold_expires_at=str(room["hold_expires_at"]) if room.get("hold_expires_at") else None,
            member_payment_status="PAID",
            paid_amount_inr=int(caller_member.get("paid_amount_inr") or budget_tier),
        )

    if room_status == "MYSTERY_LOCKED":
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "INVALID_ROOM_STATE",
            "Mystery pass is already locked for this squad.",
        )

    now = datetime.now(timezone.utc)
    # Count payments from a read taken after our own write, so that when two members
    # pay at once, whichever writes last sees both shares.
    fresh_members = await asyncio.to_thread(
        _mark_member_paid_sync,
        str(room["id"]),
        str(caller_member["id"]),
        budget_tier,
        now.isoformat(),
    )
    total_members = max(1, len(fresh_members))
    paid_count = sum(1 for m in fresh_members if str(m.get("payment_status")).upper() == "PAID")

    qr_sig: str | None = None
    if paid_count >= total_members:
        new_status = "MYSTERY_LOCKED"
        hold_expires_at: str | None = None
        veg_count, non_veg_count = compute_dietary_split(fresh_members)
        _, qr_sig = build_signed_qr_payload(
            room_code=str(room["room_code"]),
            pax_count=total_members,
            veg_count=veg_count,
            non_veg_count=non_veg_count,
            budget_tier_inr=budget_tier,
        )
    else:
        new_status = "PAYMENT_HOLD"
        existing_hold = room.get("hold_expires_at")
        hold_expires_at = (
            str(existing_hold)
            if existing_hold
            else (now + timedelta(minutes=15)).isoformat()
        )

    new_status = await asyncio.to_thread(
        _advance_payment_state_sync,
        str(room["id"]),
        new_status,
        hold_expires_at,
        qr_sig,
    )
    if new_status != "PAYMENT_HOLD":
        hold_expires_at = None

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="PAYMENT_UPDATED",
        payload={
            "room_code": str(room["room_code"]),
            "status": new_status,
            "paid_count": paid_count,
            "total_members": total_members,
            "hold_expires_at": hold_expires_at,
        },
    )

    return LockPassResponse(
        room_code=str(room["room_code"]),
        status=new_status,
        paid_count=paid_count,
        total_members=total_members,
        hold_expires_at=hold_expires_at,
        member_payment_status="PAID",
        paid_amount_inr=budget_tier,
    )


async def _load_hold_for_host(
    room_code: str, student: StudentProfileOut
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Return the room and roster if the caller hosts it and a payment hold is running."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")
    room, members, match_row = bundle
    if str(room["host_id"]) != student.id:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "ONLY_HOST_CAN_RESIZE",
            "Only the squad host can resize or release the table.",
        )
    room, members, match_row, _ = await enforce_hold_expiry_if_needed(room, members, match_row)
    if str(room["status"]) != "PAYMENT_HOLD":
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "INVALID_ROOM_STATE",
            f"No payment hold is running (current status: {room['status']}).",
        )
    return room, members


@router.post("/{room_code}/resize", response_model=LockPassResponse)
async def resize_to_paid(
    room_code: str,
    student: StudentProfileOut = Depends(require_verified_student),
) -> LockPassResponse:
    """Lock the table for the members who already paid and drop the rest."""
    room, members = await _load_hold_for_host(room_code, student)
    paid = [m for m in members if str(m.get("payment_status")).upper() == "PAID"]
    if len(paid) < 2:
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "NOT_ENOUGH_PAID_MEMBERS",
            "At least 2 paid members are needed to lock a smaller table.",
        )

    budget_tier = int(room["budget_tier_inr"])
    veg_count, non_veg_count = compute_dietary_split(paid)
    _, qr_sig = build_signed_qr_payload(
        room_code=str(room["room_code"]),
        pax_count=len(paid),
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        budget_tier_inr=budget_tier,
    )
    unpaid_ids = [str(m["id"]) for m in members if m not in paid]
    await asyncio.to_thread(_commit_resize_sync, str(room["id"]), unpaid_ids, len(paid), qr_sig)

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="ROOM_UPDATED",
        payload={"room_code": str(room["room_code"]), "status": "MYSTERY_LOCKED"},
    )
    return LockPassResponse(
        room_code=str(room["room_code"]),
        status="MYSTERY_LOCKED",
        paid_count=len(paid),
        total_members=len(paid),
        hold_expires_at=None,
        member_payment_status="PAID",
        paid_amount_inr=budget_tier,
    )


@router.post("/{room_code}/release", status_code=status.HTTP_204_NO_CONTENT)
async def release_hold(
    room_code: str,
    student: StudentProfileOut = Depends(require_verified_student),
) -> None:
    """Give up the held table now and refund every paid share."""
    room, _members = await _load_hold_for_host(room_code, student)
    await asyncio.to_thread(_expire_hold_sync, str(room["id"]))
    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="ROOM_UPDATED",
        payload={"room_code": str(room["room_code"]), "status": "LOBBY_OPEN"},
    )


@router.post("/{room_code}/reroll", response_model=ReRollResponse)
async def reroll_mystery_match(
    room_code: str,
    request: Request,
    student: StudentProfileOut = Depends(require_verified_student),
) -> ReRollResponse:
    """Spend 1 monthly Re-Roll Token pre-T-45 to swap to a different hidden restaurant."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    is_member = str(room["host_id"]) == student.id or any(
        str(m.get("user_id") or "") == student.id for m in members
    )
    if not is_member:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can use a Re-Roll Token.",
        )

    room, members, match_row, hold_expired = await enforce_hold_expiry_if_needed(
        room, members, match_row
    )
    if hold_expired:
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "HOLD_EXPIRED",
            "15-minute payment hold expired. Re-match the lobby first.",
        )

    room_status = str(room["status"])
    if match_row is None or room_status not in (
        "YIELD_MATCHED",
        "PAYMENT_HOLD",
        "MYSTERY_LOCKED",
        "UNVEILED_T45",
    ):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "INVALID_ROOM_STATE",
            f"Room cannot be re-rolled in state {room_status}.",
        )

    now = datetime.now(timezone.utc)
    reveal_at = _parse_iso_utc(match_row.get("reveal_at"))
    if bool(match_row.get("is_revealed")) or room_status == "UNVEILED_T45" or (
        reveal_at is not None and now >= reveal_at
    ):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "POST_REVEAL_LOCKED",
            "Venue has already been unveiled at T-45. Passes are locked for kitchen prep.",
        )

    current_month = now.strftime("%Y-%m")
    tokens_available, stored_month = await asyncio.to_thread(
        _get_student_reroll_state_sync, student.id
    )
    if stored_month != current_month:
        tokens_available = 1
        await asyncio.to_thread(_reset_monthly_reroll_sync, student.id, current_month)

    if tokens_available < 1:
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "NO_REROLL_TOKENS",
            "You have used your 1 free monthly Re-Roll Token for this month.",
        )

    prior_venue_id = str(match_row.get("matched_venue_id") or "")
    existing_excluded = [str(v) for v in (room.get("excluded_venue_ids") or []) if v]
    excluded = list(dict.fromkeys([*existing_excluded, prior_venue_id])) if prior_venue_id else existing_excluded

    connector: SwiggyMcpConnector = (
        getattr(request.app.state, "swiggy_mcp", None) or SwiggyMcpConnector(settings)
    )
    try:
        new_result = await run_yield_match(
            connector=connector,
            room={**room, "excluded_venue_ids": excluded},
            members=members,
        )
    except NoEligibleVenuesError as exc:
        raise _http_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "NO_ALTERNATIVE_VENUES",
            exc.message,
            suggestions=exc.suggestions,
        )

    tokens_remaining = tokens_available - 1
    budget_tier = int(room["budget_tier_inr"])
    qr_sig: str | None = None
    if room_status == "MYSTERY_LOCKED":
        veg_count, non_veg_count = compute_dietary_split(members)
        _, qr_sig = build_signed_qr_payload(
            room_code=str(room["room_code"]),
            pax_count=max(1, len(members)),
            veg_count=veg_count,
            non_veg_count=non_veg_count,
            budget_tier_inr=budget_tier,
        )

    await asyncio.to_thread(
        _commit_reroll_sync,
        str(room["id"]),
        student.id,
        tokens_remaining,
        current_month,
        excluded,
        new_result,
        budget_tier,
        qr_sig,
    )

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="MATCH_REROLLED",
        payload={
            "room_code": str(room["room_code"]),
            "mystery_token": new_result.mystery_token,
            "status": room_status,
        },
    )

    return ReRollResponse(
        room_code=str(room["room_code"]),
        tokens_remaining=tokens_remaining,
        mystery_match=new_result.masked_view,
    )


@router.post("/{room_code}/cancel", response_model=CancelDineCashResponse)
async def cancel_to_dinecash(
    room_code: str,
    student: StudentProfileOut = Depends(require_verified_student),
) -> CancelDineCashResponse:
    """Cancel pre-T-45 lock and convert 90% of paid shares into closed-loop Swiggy DineCash."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    is_member = str(room["host_id"]) == student.id or any(
        str(m.get("user_id") or "") == student.id for m in members
    )
    if not is_member:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can cancel this pass.",
        )

    room_status = str(room["status"])
    if room_status not in ("YIELD_MATCHED", "PAYMENT_HOLD", "MYSTERY_LOCKED", "UNVEILED_T45"):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "INVALID_ROOM_STATE",
            f"Room cannot be cancelled in state {room_status}.",
        )

    now = datetime.now(timezone.utc)
    reveal_at = _parse_iso_utc(match_row.get("reveal_at")) if match_row else None
    if (
        (match_row and bool(match_row.get("is_revealed")))
        or room_status == "UNVEILED_T45"
        or (reveal_at is not None and now >= reveal_at)
    ):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "POST_REVEAL_LOCKED",
            "Venue has already been unveiled at T-45. Prepaid passes are non-refundable.",
        )

    credited, new_balance = await asyncio.to_thread(
        _commit_cancel_dinecash_sync,
        str(room["id"]),
        members,
        student.id,
    )

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="ROOM_UPDATED",
        payload={"room_code": str(room["room_code"]), "status": "CANCELLED_DINECASH"},
    )

    return CancelDineCashResponse(
        room_code=str(room["room_code"]),
        status="CANCELLED_DINECASH",
        credited_dinecash_inr=credited,
        new_dinecash_balance_inr=new_balance,
    )
