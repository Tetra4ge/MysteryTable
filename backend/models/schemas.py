"""Pydantic v2 request and response schemas for MysteryTable API."""

from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    """Structured error payload returned on 4xx/5xx responses."""

    code: str
    message: str
    request_id: str | None = None


class ErrorResponse(BaseModel):
    """Top-level error envelope."""

    error: ErrorDetail


class StudentProfileOut(BaseModel):
    """Verified student profile returned by /auth/me and auth dependencies."""

    id: str
    email: str
    display_name: str
    college_domain: str
    campus_id: str
    is_verified: bool
    monthly_rerolls_remaining: int = Field(ge=0)
    dinecash_balance_inr: int = Field(ge=0)


class CampusVerifyRequest(BaseModel):
    """Optional profile update for campus hub selection or display name."""

    campus_id: str | None = None
    display_name: str | None = None
