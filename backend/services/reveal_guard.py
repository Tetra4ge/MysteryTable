"""Server-enforced T-45 reveal guard, AES-GCM decryption, and Swiggy Scenes MCP pairing."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status

from core.config import settings
from core.supabase_admin import get_supabase_admin
from mcp_client import SwiggyMcpConnector, scenes_tools
from models.schemas import (
    CheckInVerifyResponse,
    RevealStatusResponse,
    RevealedPassOut,
    RevealedVenueView,
    ScenesEvent,
)
from routers.squads import _load_room_bundle_sync, _parse_iso_utc, broadcast_room_event
from services.clue_masker import (
    build_signed_qr_payload,
    decrypt_venue_payload,
    verify_qr_payload,
)
from services.yield_matcher import compute_dietary_split

logger = logging.getLogger("mysterytable.services.reveal_guard")

_IST = timezone(timedelta(hours=5, minutes=30))


def _http_error(status_code: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=status_code, detail={"error": {"code": code, "message": message}})


def _claim_reveal_lock_sync(room_id: str, new_reveal_at_iso: str | None = None) -> bool:
    """Atomically flip is_revealed from False -> True; returns True if this caller won the race."""
    admin = get_supabase_admin()
    patch_payload: dict[str, Any] = {"is_revealed": True}
    if new_reveal_at_iso is not None:
        patch_payload["reveal_at"] = new_reveal_at_iso

    res = (
        admin.table("mystery_matches")
        .update(patch_payload)
        .eq("room_id", room_id)
        .eq("is_revealed", False)
        .execute()
    )
    rows = res.data or []
    return len(rows) > 0


def _persist_unveiled_state_sync(
    room_id: str,
    scenes_event_payload: dict[str, Any] | None,
    qr_signature: str | None,
) -> None:
    admin = get_supabase_admin()
    match_patch: dict[str, Any] = {"scenes_event_payload": scenes_event_payload}
    if qr_signature is not None:
        match_patch["qr_signature"] = qr_signature
    admin.table("mystery_matches").update(match_patch).eq("room_id", room_id).execute()
    admin.table("squad_rooms").update({"status": "UNVEILED_T45"}).eq("id", room_id).execute()


def _build_revealed_pass(
    room: dict[str, Any],
    members: list[dict[str, Any]],
    match_row: dict[str, Any],
    scenes_override: ScenesEvent | None = None,
) -> RevealedPassOut:
    secret_venue = decrypt_venue_payload(str(match_row["encrypted_venue_payload"]))
    veg_count, non_veg_count = compute_dietary_split(members)
    budget_tier = int(room["budget_tier_inr"])
    pax_count = max(1, len(members))

    qr_payload, qr_sig = build_signed_qr_payload(
        room_code=str(room["room_code"]),
        pax_count=pax_count,
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        budget_tier_inr=budget_tier,
    )

    paired_event = scenes_override
    if paired_event is None and isinstance(match_row.get("scenes_event_payload"), dict):
        try:
            paired_event = ScenesEvent.model_validate(match_row["scenes_event_payload"])
        except Exception:
            paired_event = None

    return RevealedPassOut(
        mystery_token=str(match_row["mystery_token"]),
        venue=RevealedVenueView(
            venue_id=str(secret_venue.get("venue_id") or match_row.get("matched_venue_id") or ""),
            name=str(secret_venue.get("name") or "Mystery Venue"),
            rating=float(secret_venue.get("rating") or 4.3),
            address=str(secret_venue.get("address") or ""),
            locality=str(secret_venue.get("locality") or ""),
            lat=float(secret_venue.get("lat") or room["campus_lat"]),
            lng=float(secret_venue.get("lng") or room["campus_lng"]),
            distance_km=float(secret_venue.get("distance_km") or 0.0),
        ),
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        veg_combo_items=[str(item) for item in (secret_venue.get("veg_combo_items") or [])],
        non_veg_combo_items=[str(item) for item in (secret_venue.get("non_veg_combo_items") or [])],
        estimated_retail_value_inr=int(secret_venue.get("estimated_retail_value_inr") or budget_tier * 2),
        paid_per_head_inr=budget_tier,
        qr_payload=qr_payload,
        qr_signature=str(match_row.get("qr_signature") or qr_sig),
        paired_scenes_event=paired_event,
    )


async def get_or_trigger_reveal(
    room_code: str,
    connector: SwiggyMcpConnector,
    caller_user_id: str,
    force_time_warp: bool = False,
) -> RevealStatusResponse:
    """Enforce T-45 reveal gate, idempotently decrypt venue, pair Swiggy Scenes, and broadcast."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    is_member = str(room["host_id"]) == caller_user_id or any(
        str(m.get("user_id") or "") == caller_user_id for m in members
    )
    if not is_member:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can access reveal status.",
        )

    room_status = str(room["status"])
    if match_row is None or room_status not in ("MYSTERY_LOCKED", "UNVEILED_T45", "CHECKED_IN"):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "SQUAD_PAYMENT_INCOMPLETE",
            f"All squad shares must be locked before T-45 reveal (current status: {room_status}).",
        )

    server_now = datetime.now(timezone.utc)
    server_now_iso = server_now.isoformat()
    reveal_dt = _parse_iso_utc(match_row.get("reveal_at")) or server_now
    slot_time_str = str(room["slot_time"])

    # Already unveiled short-circuit
    if bool(match_row.get("is_revealed")) or room_status in ("UNVEILED_T45", "CHECKED_IN"):
        revealed_pass = _build_revealed_pass(room, members, match_row)
        return RevealStatusResponse(
            room_code=str(room["room_code"]),
            status="UNVEILED_T45" if room_status == "MYSTERY_LOCKED" else room_status,
            is_revealed=True,
            reveal_at=reveal_dt.isoformat(),
            slot_time=slot_time_str,
            server_time=server_now_iso,
            seconds_remaining=0,
            revealed_pass=revealed_pass,
        )

    seconds_remaining = max(0, int((reveal_dt - server_now).total_seconds()))
    if seconds_remaining > 0 and not force_time_warp:
        return RevealStatusResponse(
            room_code=str(room["room_code"]),
            status=room_status,
            is_revealed=False,
            reveal_at=reveal_dt.isoformat(),
            slot_time=slot_time_str,
            server_time=server_now_iso,
            seconds_remaining=seconds_remaining,
            revealed_pass=None,
        )

    if force_time_warp and not (settings.ENABLE_DEMO_CONTROLS or settings.ENABLE_DEMO_STUDENT_BYPASS):
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "DEMO_CONTROLS_DISABLED",
            "Presenter Time-Warp is disabled in this environment.",
        )

    room_id = str(room["id"])
    new_reveal_iso = server_now_iso if force_time_warp else None
    won_lock = await asyncio.to_thread(_claim_reveal_lock_sync, room_id, new_reveal_iso)

    if not won_lock:
        # Concurrent caller won the race; wait briefly and return the persisted record
        await asyncio.sleep(0.15)
        refreshed = await asyncio.to_thread(_load_room_bundle_sync, room_code)
        if refreshed is not None and refreshed[2] is not None:
            r_room, r_members, r_match = refreshed
            return RevealStatusResponse(
                room_code=str(r_room["room_code"]),
                status=str(r_room["status"]),
                is_revealed=True,
                reveal_at=str(r_match.get("reveal_at") or server_now_iso),
                slot_time=str(r_room["slot_time"]),
                server_time=datetime.now(timezone.utc).isoformat(),
                seconds_remaining=0,
                revealed_pass=_build_revealed_pass(r_room, r_members, r_match),
            )

    revealed_pass = _build_revealed_pass(room, members, match_row)
    venue = revealed_pass.venue

    scenes_events: list[ScenesEvent] = []
    try:
        scenes_events = await scenes_tools.discover_nearby_events(
            connector=connector,
            lat=venue.lat,
            lng=venue.lng,
            radius_km=5.0,
            locality=venue.locality,
            room_id=room_id,
            campus_id=str(room["campus_id"]),
            on_date=(_parse_iso_utc(room["slot_time"]) or server_now).astimezone(_IST).date(),
        )
    except Exception as exc:
        logger.warning("Scenes MCP discover_events failed for room=%s: %s", room_code, exc)

    top_event = scenes_events[0] if scenes_events else None
    top_event_dict = top_event.model_dump() if top_event is not None else None

    await asyncio.to_thread(
        _persist_unveiled_state_sync,
        room_id,
        top_event_dict,
        revealed_pass.qr_signature,
    )

    revealed_pass.paired_scenes_event = top_event

    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="PASS_REVEALED",
        payload={
            "room_code": str(room["room_code"]),
            "status": "UNVEILED_T45",
            "mystery_token": revealed_pass.mystery_token,
        },
    )
    await broadcast_room_event(
        room_code=str(room["room_code"]),
        event="MCP_TRACE_APPENDED",
        payload={"room_code": str(room["room_code"]), "tool_name": "discover_events"},
    )

    return RevealStatusResponse(
        room_code=str(room["room_code"]),
        status="UNVEILED_T45",
        is_revealed=True,
        reveal_at=new_reveal_iso or reveal_dt.isoformat(),
        slot_time=slot_time_str,
        server_time=datetime.now(timezone.utc).isoformat(),
        seconds_remaining=0,
        revealed_pass=revealed_pass,
    )


def _mark_room_checked_in_sync(room_id: str) -> None:
    admin = get_supabase_admin()
    admin.table("squad_rooms").update({"status": "CHECKED_IN"}).eq("id", room_id).execute()


async def verify_and_check_in_room(
    room_code: str,
    qr_payload: str,
    caller_user_id: str,
) -> CheckInVerifyResponse:
    """Verify HMAC-signed QR payload for an unveiled room and transition status to CHECKED_IN."""
    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    is_member = str(room["host_id"]) == caller_user_id or any(
        str(m.get("user_id") or "") == caller_user_id for m in members
    )
    if not is_member:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can verify this pass.",
        )

    room_status = str(room["status"])
    canonical_code = str(room["room_code"]).strip().upper()
    if match_row is None or room_status not in ("UNVEILED_T45", "CHECKED_IN"):
        raise _http_error(
            status.HTTP_409_CONFLICT,
            "PASS_NOT_UNVEILED",
            "Check-in opens once the venue is unveiled at T-45.",
        )

    cleaned = qr_payload.strip()
    parts = cleaned.split("|")
    payload_room = parts[1].strip().upper() if len(parts) == 6 else ""
    if payload_room != canonical_code or not verify_qr_payload(cleaned):
        raise _http_error(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_QR_SIGNATURE",
            "QR signature check failed. Pass may be tampered with or from another room.",
        )

    veg_count, non_veg_count = compute_dietary_split(members)
    pax_count = max(1, len(members))
    budget_tier = int(room["budget_tier_inr"])

    if room_status != "CHECKED_IN":
        await asyncio.to_thread(_mark_room_checked_in_sync, str(room["id"]))
        await broadcast_room_event(
            room_code=canonical_code,
            event="ROOM_UPDATED",
            payload={"room_code": canonical_code, "status": "CHECKED_IN"},
        )

    return CheckInVerifyResponse(
        room_code=canonical_code,
        status="CHECKED_IN",
        valid=True,
        pax_count=pax_count,
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        budget_tier_inr=budget_tier,
        message=(
            "Pass already checked in — table confirmed."
            if room_status == "CHECKED_IN"
            else f"Verified: {pax_count} prepaid guests ({veg_count} Veg, {non_veg_count} Non-Veg)."
        ),
    )
