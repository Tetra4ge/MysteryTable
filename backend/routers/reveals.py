"""T-45 reveal status and presenter Time-Warp endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from core.config import settings
from core.security import require_verified_student
from mcp_client import SwiggyMcpConnector
from models.schemas import RevealStatusResponse, StudentProfileOut
from services.reveal_guard import get_or_trigger_reveal

router = APIRouter(prefix="/api/reveals", tags=["reveals"])


@router.get("/{room_code}/status", response_model=RevealStatusResponse)
async def get_reveal_status(
    room_code: str,
    request: Request,
    student: StudentProfileOut = Depends(require_verified_student),
) -> RevealStatusResponse:
    """Return server-synced countdown or trigger T-45 reveal once reveal_at is reached."""
    connector: SwiggyMcpConnector = (
        getattr(request.app.state, "swiggy_mcp", None) or SwiggyMcpConnector(settings)
    )
    return await get_or_trigger_reveal(
        room_code=room_code,
        connector=connector,
        caller_user_id=student.id,
        force_time_warp=False,
    )


@router.post("/{room_code}/demo-fast-forward", response_model=RevealStatusResponse)
async def demo_fast_forward_reveal(
    room_code: str,
    request: Request,
    student: StudentProfileOut = Depends(require_verified_student),
) -> RevealStatusResponse:
    """Presenter simulator control: fast-forward clock to T-45:00 and trigger Scenes reveal."""
    connector: SwiggyMcpConnector = (
        getattr(request.app.state, "swiggy_mcp", None) or SwiggyMcpConnector(settings)
    )
    return await get_or_trigger_reveal(
        room_code=room_code,
        connector=connector,
        caller_user_id=student.id,
        force_time_warp=True,
    )
