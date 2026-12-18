"""Judge inspector: the Swiggy MCP calls behind one squad room."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, status

from core.config import settings
from core.security import require_verified_student
from models.schemas import McpTraceResponse, RedactionDiffSummary, StudentProfileOut
from routers.squads import _http_error, _load_room_bundle_sync, _parse_clues_payload
from services.trace_logger import get_room_traces

router = APIRouter(prefix="/api/mcp-trace", tags=["traces"])

# Mirrors the venue payload sealed by services.yield_matcher.
SEALED_FIELDS = ["venue_id", "name", "address", "lat", "lng", "offer_id"]


@router.get("/{room_code}", response_model=McpTraceResponse)
async def get_mcp_trace(
    room_code: str,
    student: StudentProfileOut = Depends(require_verified_student),
) -> McpTraceResponse:
    """Return raw MCP calls. These name the venue, so this is for demos only."""
    if not settings.ENABLE_DEMO_CONTROLS:
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "TRACE_INSPECTOR_DISABLED",
            "The MCP trace inspector is disabled in this environment.",
        )

    bundle = await asyncio.to_thread(_load_room_bundle_sync, room_code)
    if bundle is None:
        raise _http_error(status.HTTP_404_NOT_FOUND, "ROOM_NOT_FOUND", "Squad room not found.")

    room, members, match_row = bundle
    if str(room["host_id"]) != student.id and not any(
        str(m.get("user_id") or "") == student.id for m in members
    ):
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "NOT_A_SQUAD_MEMBER",
            "Only joined squad members can inspect this room.",
        )

    traces = await get_room_traces(str(room["id"]))

    diff: RedactionDiffSummary | None = None
    if match_row is not None:
        clues, _tags, _retail = _parse_clues_payload(match_row.get("public_clues"), 0)
        zone = match_row.get("blurred_zone") or {}
        diff = RedactionDiffSummary(
            mystery_token=match_row.get("mystery_token"),
            is_revealed=bool(match_row.get("is_revealed")),
            sealed_fields=SEALED_FIELDS,
            exposed_student_clues=clues,
            blurred_radius_meters=zone.get("radius_meters"),
        )

    return McpTraceResponse(
        room_code=str(room["room_code"]),
        redaction_diff=diff,
        **{k: v for k, v in traces.items() if k != "room_id"},
    )
