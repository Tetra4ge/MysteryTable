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


class BlurredZone(BaseModel):
    """Jittered circular zone shown on Leaflet prior to T-45 unveil."""

    anchor_lat: float
    anchor_lng: float
    radius_meters: int = Field(default=950, ge=100)


class SynthesizedComboOutput(BaseModel):
    """Structured Gemini 2.5 Flash output for fixed-tier Veg/Non-Veg combos and clues."""

    veg_combo_items: list[str]
    non_veg_combo_items: list[str]
    estimated_retail_value_inr: int = Field(ge=199)
    public_clues: list[str] = Field(min_length=2, max_length=4)
    cuisine_highlight_tags: list[str] = Field(default_factory=list)


class MaskedMatchView(BaseModel):
    """Zero-spoiler match summary returned to squad clients before T-45."""

    mystery_token: str
    is_revealed: bool = False
    reveal_at: str
    clues: list[str]
    cuisine_tags: list[str] = Field(default_factory=list)
    estimated_retail_value_inr: int = Field(ge=0)
    blurred_zone: BlurredZone


class SquadMemberOut(BaseModel):
    """Serialized squad member state returned inside SquadStateOut."""

    id: str
    room_id: str
    user_id: str
    display_name: str = "Campus Student"
    dietary_pref: Literal["VEG", "NON_VEG"] = "VEG"
    vibe_vote: str | None = None
    payment_status: Literal["PENDING", "PAID", "REFUNDED"] = "PENDING"
    paid_amount_inr: int = Field(default=0, ge=0)
    paid_at: str | None = None


class SquadStateOut(BaseModel):
    """Authoritative zero-spoiler squad room projection returned by /api/squads/{room_code}."""

    room_id: str
    room_code: str
    host_id: str
    status: str
    campus_id: str
    squad_size: int
    budget_tier_inr: int
    vibe_tag: str
    leading_vibe: str
    slot_time: str
    hold_expires_at: str | None = None
    veg_count: int = Field(ge=0)
    non_veg_count: int = Field(ge=0)
    members: list[SquadMemberOut]
    mystery_match: MaskedMatchView | None = None
    revealed_pass: dict[str, Any] | None = None
    server_time: str


MatchTriggerResponse = SquadStateOut


class MatchRequest(BaseModel):
    """Optional retry settings after a match finds nothing."""

    radius_km: float = Field(default=5.0, ge=1.0, le=6.5)
    upgrade_tier_inr: Literal[299, 399] | None = None


class LockPassRequest(BaseModel):
    """Prepaid per-head checkout payload for locking a squad member's share."""

    payment_method: Literal["SWIGGY_UPI", "SIMULATED_UPI"] = "SIMULATED_UPI"


class LockPassResponse(BaseModel):
    """Response returned after locking a squad member's per-head pass share."""

    room_code: str
    status: str
    paid_count: int = Field(ge=0)
    total_members: int = Field(ge=1)
    hold_expires_at: str | None = None
    member_payment_status: Literal["PENDING", "PAID", "REFUNDED"]
    paid_amount_inr: int = Field(ge=0)


class ReRollResponse(BaseModel):
    """Response returned after spending 1 monthly Re-Roll Token pre-T-45."""

    room_code: str
    tokens_remaining: int = Field(ge=0)
    mystery_match: MaskedMatchView


class CancelDineCashResponse(BaseModel):
    """Response returned when cancelling pre-T-45 to closed-loop Swiggy DineCash."""

    room_code: str
    status: str
    credited_dinecash_inr: int = Field(ge=0)
    new_dinecash_balance_inr: int = Field(ge=0)


class RevealedVenueView(BaseModel):
    """Decrypted restaurant identity revealed only at T-45."""

    venue_id: str
    name: str
    rating: float
    address: str
    locality: str
    lat: float
    lng: float
    distance_km: float


class RevealedPassOut(BaseModel):
    """Full unveiled MysteryTable pass including QR payload and paired Scenes event."""

    mystery_token: str
    venue: RevealedVenueView
    veg_count: int = Field(ge=0)
    non_veg_count: int = Field(ge=0)
    veg_combo_items: list[str] = Field(default_factory=list)
    non_veg_combo_items: list[str] = Field(default_factory=list)
    estimated_retail_value_inr: int = Field(ge=0)
    paid_per_head_inr: int = Field(ge=0)
    qr_payload: str
    qr_signature: str | None = None
    paired_scenes_event: ScenesEvent | None = None


class RevealStatusResponse(BaseModel):
    """Server-enforced T-45 countdown and reveal status response."""

    room_code: str
    status: str
    is_revealed: bool
    reveal_at: str
    slot_time: str
    server_time: str
    seconds_remaining: int = Field(ge=0)
    revealed_pass: RevealedPassOut | None = None


class CheckInVerifyRequest(BaseModel):
    """QR redemption payload submitted for host-side HMAC verification."""

    qr_payload: str = Field(min_length=1, max_length=256)


class CheckInVerifyResponse(BaseModel):
    """Verification outcome after checking HMAC signature and room check-in state."""

    room_code: str
    status: str
    valid: bool
    pax_count: int = Field(ge=1)
    veg_count: int = Field(ge=0)
    non_veg_count: int = Field(ge=0)
    budget_tier_inr: int = Field(ge=0)
    message: str


class McpTraceStepOut(BaseModel):
    """One Swiggy MCP tool call, as shown in the judge inspector."""

    trace_id: str
    step_index: int
    mcp_server: Literal["swiggy-dineout", "swiggy-scenes"]
    tool_name: str
    latency_ms: int
    is_cached_replay: bool
    request_payload: dict[str, Any]
    response_payload: dict[str, Any]
    created_at: str


class RedactionDiffSummary(BaseModel):
    """What stays sealed versus what students see."""

    mystery_token: str | None = None
    is_revealed: bool = False
    sealed_fields: list[str]
    exposed_student_clues: list[str]
    blurred_radius_meters: int | None = None


class McpTraceResponse(BaseModel):
    room_code: str
    total_calls: int
    total_latency_ms: int
    live_calls_count: int
    replay_calls_count: int
    steps: list[McpTraceStepOut]
    redaction_diff: RedactionDiffSummary | None = None
