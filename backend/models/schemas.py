"""Pydantic v2 request and response schemas for MysteryTable API."""

from typing import Any, Literal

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


class DineoutRestaurant(BaseModel):
    """Normalized Swiggy Dineout candidate restaurant."""

    venue_id: str
    name: str
    rating: float = Field(ge=0.0, le=5.0)
    distance_km: float = Field(ge=0.0)
    commute_minutes: int | None = None
    address: str = ""
    locality: str = ""
    lat: float | None = None
    lng: float | None = None
    cuisines: list[str] = Field(default_factory=list)
    vibe_tags: list[str] = Field(default_factory=list)
    avg_cost_for_two_inr: int | None = None
    image_url: str | None = None


class DineoutSlot(BaseModel):
    """Normalized afternoon dining slot returned by get_available_slots."""

    venue_id: str
    slot_time_iso: str
    display_time: str
    available_seats: int | None = None
    is_off_peak: bool = True
    slot_id: int | None = None
    item_id: str | None = None
    reservation_time: int | None = None


class DineoutOffer(BaseModel):
    """Normalized Dineout offer from search_restaurants_dineout or get_restaurant_details."""

    venue_id: str
    offer_id: str = ""
    title: str
    discount_pct: int | None = None
    min_bill_inr: int | None = None
    offer_category: str | None = None
    terms: str | None = None


class DineoutCandidateDetails(BaseModel):
    """Enriched venue address, coordinates, timings, and offers from get_restaurant_details."""

    venue_id: str
    address: str = ""
    lat: float | None = None
    lng: float | None = None
    timings: str | None = None
    offers: list[DineoutOffer] = Field(default_factory=list)


class ScenesEvent(BaseModel):
    """Normalized Swiggy Scenes event returned by discover_events / get_event_details."""

    event_id: str
    title: str
    category: str = "Live Event"
    venue_name: str = ""
    area: str = ""
    address: str = ""
    lat: float | None = None
    lng: float | None = None
    distance_from_cafe_km: float | None = None
    start_time_display: str = ""
    price_inr: int | None = None
    booking_url: str | None = None


class McpToolExecution(BaseModel):
    """Structured audit record for each Swiggy MCP tool invocation."""

    mcp_server: Literal["swiggy-dineout", "swiggy-scenes"]
    tool_name: str
    request_payload: dict[str, Any]
    response_payload: dict[str, Any]
    latency_ms: int = Field(ge=0)
    is_cached_replay: bool = False
    fallback_reason: str | None = None
