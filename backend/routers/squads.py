"""Squad room state and autonomous Dineout MCP yield-matching endpoints."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status

from core.config import settings
from core.security import require_verified_student
from core.supabase_admin import get_supabase_admin
from mcp_client import SwiggyMcpConnector
from models.schemas import (
    BlurredZone,
    MaskedMatchView,
    SquadMemberOut,
    SquadStateOut,
    StudentProfileOut,
)
from services.clue_masker import decrypt_venue_payload
from services.yield_matcher import (
    NoEligibleVenuesError,
    YieldMatchResult,
    compute_dietary_split,
    compute_leading_vibe,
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
                "qr_signature": match_row.get("qr_signature"),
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

    return _build_squad_state(room, members, match_row)


@router.post("/{room_code}/match", response_model=SquadStateOut)
async def match_squad_table(
    room_code: str,
    request: Request,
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

    connector: SwiggyMcpConnector = (
        getattr(request.app.state, "swiggy_mcp", None) or SwiggyMcpConnector(settings)
    )

    try:
        match_result = await run_yield_match(connector=connector, room=room, members=members)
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
