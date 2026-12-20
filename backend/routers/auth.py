"""Authentication & verified student profile endpoints."""

import asyncio

from fastapi import APIRouter, Depends

from core.campus import CAMPUS_HUBS, sanitize_campus_id
from core.security import require_verified_student
from core.supabase_admin import get_supabase_admin
from models.schemas import CampusVerifyRequest, StudentProfileOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/hubs")
async def list_campus_hubs() -> dict[str, list[dict[str, object]]]:
    """Return all built-in campus hubs grouped by city metadata."""
    return {
        "hubs": [
            {
                "campus_id": hub.campus_id,
                "name": hub.name,
                "city": hub.city,
                "lat": hub.lat,
                "lng": hub.lng,
                "colleges_hint": hub.colleges_hint,
            }
            for hub in CAMPUS_HUBS.values()
        ]
    }


@router.get("/me", response_model=StudentProfileOut)
async def get_my_profile(
    student: StudentProfileOut = Depends(require_verified_student),
) -> StudentProfileOut:
    """Return the currently authenticated, campus-verified student profile."""
    return student


def _update_student_campus_sync(
    student_id: str, payload: CampusVerifyRequest
) -> StudentProfileOut | None:
    updates: dict[str, str] = {}
    if payload.campus_id:
        updates["campus_id"] = sanitize_campus_id(payload.campus_id)
    if payload.display_name and payload.display_name.strip():
        updates["display_name"] = payload.display_name.strip()[:80]
    if not updates:
        return None

    admin = get_supabase_admin()
    res = (
        admin.table("student_profiles")
        .update(updates)
        .eq("id", student_id)
        .execute()
    )
    if res.data and isinstance(res.data[0], dict):
        return StudentProfileOut.model_validate(res.data[0])
    return None


@router.patch("/me", response_model=StudentProfileOut)
async def update_my_profile(
    payload: CampusVerifyRequest,
    student: StudentProfileOut = Depends(require_verified_student),
) -> StudentProfileOut:
    """Update the verified student's active campus hub or display name."""
    updated = await asyncio.to_thread(_update_student_campus_sync, student.id, payload)
    return updated or student
