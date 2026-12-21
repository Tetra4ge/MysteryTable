"""Autonomous off-peak yield scorer and Gemini 2.5 Flash combo synthesizer."""

from __future__ import annotations

import asyncio
import logging
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

from google import genai
from google.genai import types as genai_types

from core.config import settings
from mcp_client.dineout_tools import (
    CandidateEnrichment,
    fetch_candidates_slots_and_details,
    search_restaurants_dineout,
)
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import BlurredZone, MaskedMatchView, SynthesizedComboOutput
from services.clue_masker import (
    compute_reveal_at,
    encrypt_venue_payload,
    generate_mystery_token,
    jitter_coordinates,
    sanitize_clues,
)

logger = logging.getLogger("mysterytable.services.yield_matcher")


class NoEligibleVenuesError(Exception):
    """Raised when no candidate restaurants satisfy quality, distance, and slot constraints."""

    def __init__(self, message: str, suggestions: list[str] | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.suggestions = suggestions or [
            "Try expanding search radius to 6.5 km",
            "Consider upgrading to the ₹299 Squad Feast tier",
            "Select an alternate weekday slot between 3:00 PM and 5:30 PM",
        ]


_IST = timezone(timedelta(hours=5, minutes=30))


def is_yield_day(slot_time: datetime, include_friday: bool = False) -> bool:
    """True when the reservation falls on an off-peak day (Mon-Thu, optionally Fri) in IST."""
    last_day = 4 if include_friday else 3
    return slot_time.astimezone(_IST).weekday() <= last_day


@dataclass
class YieldMatchResult:
    """Sealed match persistence payload plus zero-spoiler client projection."""

    matched_venue_id: str
    mystery_token: str
    encrypted_venue_payload: str
    public_clues: list[str]
    blurred_zone: BlurredZone
    reveal_at: datetime
    masked_view: MaskedMatchView
    veg_count: int
    non_veg_count: int
    leading_vibe: str
    yield_score: float


def compute_dietary_split(members: list[dict[str, Any]]) -> tuple[int, int]:
    """Return (veg_count, non_veg_count) across joined squad members."""
    veg_count = 0
    non_veg_count = 0
    for member in members:
        pref = str(member.get("dietary_pref") or "VEG").upper()
        if pref == "NON_VEG":
            non_veg_count += 1
        else:
            veg_count += 1
    return veg_count, non_veg_count


def compute_leading_vibe(
    members: list[dict[str, Any]],
    host_id: str,
    default_vibe: str,
) -> str:
    """Pick majority vibe vote across squad members, using host vote as tie-breaker."""
    votes: list[str] = []
    host_vote: str | None = None

    for member in members:
        vote = member.get("vibe_vote")
        if isinstance(vote, str) and vote.strip():
            cleaned = vote.strip()
            votes.append(cleaned)
            if str(member.get("user_id") or "") == host_id:
                host_vote = cleaned

    if not votes:
        return default_vibe

    counts = Counter(votes)
    top_count = max(counts.values())
    leaders = [vibe for vibe, cnt in counts.items() if cnt == top_count]
    if len(leaders) == 1:
        return leaders[0]
    if host_vote and host_vote in leaders:
        return host_vote
    if default_vibe in leaders:
        return default_vibe
    return leaders[0]


def _vibe_alignment_score(item: CandidateEnrichment, leading_vibe: str) -> float:
    haystack = " ".join(
        [*item.restaurant.vibe_tags, *item.restaurant.cuisines, item.restaurant.name]
    ).lower()
    if leading_vibe.lower() in [t.lower() for t in item.restaurant.vibe_tags]:
        return 1.0
    if leading_vibe == "Chill Aesthetic Cafe" and any(
        kw in haystack for kw in ("cafe", "coffee", "italian", "bakery", "healthy")
    ):
        return 0.85
    if leading_vibe == "Boardgame & Coffee Spot" and any(
        kw in haystack for kw in ("game", "board", "coffee", "cafe", "bistro")
    ):
        return 0.85
    if leading_vibe == "Rooftop Hangout" and any(
        kw in haystack for kw in ("rooftop", "terrace", "deck", "grill", "lounge")
    ):
        return 0.85
    return 0.45


def score_candidate(item: CandidateEnrichment, leading_vibe: str) -> float:
    """Compute weighted off-peak yield score in [0.0, 1.05]."""
    max_discount = max((o.discount_pct or 10 for o in item.offers), default=10)
    offer_headroom = min(1.0, max_discount / 50.0)
    vibe_match = _vibe_alignment_score(item, leading_vibe)
    rating_norm = max(0.0, min(1.0, (item.restaurant.rating - 4.0) / 1.0))
    proximity_norm = max(0.0, min(1.0, 1.0 - (item.restaurant.distance_km / 5.0)))
    has_coords_bonus = 0.05 if (item.restaurant.lat is not None and item.restaurant.lng is not None) else 0.0

    return round(
        0.35 * offer_headroom
        + 0.25 * vibe_match
        + 0.25 * rating_norm
        + 0.15 * proximity_norm
        + has_coords_bonus,
        4,
    )


def _deterministic_combo_fallback(
    candidate: CandidateEnrichment,
    budget_tier_inr: int,
    veg_count: int,
    non_veg_count: int,
    leading_vibe: str,
) -> SynthesizedComboOutput:
    """Build deterministic fixed-tier Veg/NV combos and clues if Gemini is unavailable."""
    cuisines = candidate.restaurant.cuisines or ["Artisan Cafe", "Craft Beverages"]
    primary_cuisine = cuisines[0]
    eta = candidate.restaurant.commute_minutes or 10

    if budget_tier_inr <= 199:
        veg_unit = f"Crispy {primary_cuisine} Bowl / Bruschetta + Craft Iced Coffee"
        nv_unit = f"Peri-Peri Chicken Slider + Craft Iced Coffee"
        retail_val = 410
    elif budget_tier_inr <= 299:
        veg_unit = f"Gourmet {primary_cuisine} Platter + Loaded Fries + Cold Brew"
        nv_unit = f"Smoky Grilled Chicken Platter + Loaded Fries + Cold Brew"
        retail_val = 580
    else:
        veg_unit = f"2-Course {primary_cuisine} Tasting Combo + Cold Brew + Dessert Share"
        nv_unit = f"2-Course Chef Chicken Tasting + Cold Brew + Dessert Share"
        retail_val = 760

    veg_items = [f"{veg_count}x {veg_unit}"] if veg_count > 0 else []
    nv_items = [f"{non_veg_count}x {nv_unit}"] if non_veg_count > 0 else []
    if not veg_items and not nv_items:
        veg_items = [f"1x {veg_unit}"]

    clues = [
        f"{candidate.restaurant.distance_km:.1f} km from campus (~{eta} min ride)",
        f"{candidate.restaurant.rating:.1f}★ rated • {leading_vibe} vibe",
        f"Known for {', '.join(cuisines[:2])} & signature afternoon pours",
    ]
    return SynthesizedComboOutput(
        veg_combo_items=veg_items,
        non_veg_combo_items=nv_items,
        estimated_retail_value_inr=retail_val,
        public_clues=clues,
        cuisine_highlight_tags=cuisines[:3],
    )


async def synthesize_mystery_combo(
    candidate: CandidateEnrichment,
    budget_tier_inr: int,
    veg_count: int,
    non_veg_count: int,
    leading_vibe: str,
) -> SynthesizedComboOutput:
    """Use Gemini 2.5 Flash structured JSON output to craft fixed combos and clues."""
    if not settings.is_gemini_configured:
        return _deterministic_combo_fallback(
            candidate, budget_tier_inr, veg_count, non_veg_count, leading_vibe
        )

    cuisines_text = ", ".join(candidate.restaurant.cuisines[:4]) or "Cafe, Beverages"
    offer_titles = ", ".join(o.title for o in candidate.offers[:3]) or "Off-peak afternoon yield"
    cost_two = candidate.restaurant.avg_cost_for_two_inr or 800

    prompt = (
        "You are Swiggy MysteryTable's opaque dining combo synthesizer.\n"
        f"Target fixed all-inclusive per-head price: ₹{budget_tier_inr} (includes GST/taxes).\n"
        f"Squad dietary split: {veg_count} Veg guests, {non_veg_count} Non-Veg guests.\n"
        f"Squad vibe: {leading_vibe}.\n"
        f"Matched restaurant profile (DO NOT reveal name or address): "
        f"cuisines=[{cuisines_text}], rating={candidate.restaurant.rating}, "
        f"distance_km={candidate.restaurant.distance_km}, avg_cost_for_two=₹{cost_two}, "
        f"offers=[{offer_titles}].\n\n"
        "Tasks:\n"
        "1. Create veg_combo_items sized for veg_count (empty list if veg_count == 0).\n"
        "2. Create non_veg_combo_items sized for non_veg_count (empty list if non_veg_count == 0).\n"
        "3. Estimate per-head retail value in INR (higher than the mystery price).\n"
        "4. Write 3 enticing public_clues mentioning rating, distance/commute, vibe, and food style "
        "WITHOUT mentioning any restaurant name, street, block, or landmark."
    )

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
        response = await asyncio.wait_for(
            client.aio.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=genai_types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=SynthesizedComboOutput,
                    temperature=0.4,
                ),
            ),
            timeout=10.0,
        )

        parsed = getattr(response, "parsed", None)
        if isinstance(parsed, SynthesizedComboOutput):
            return parsed
        if isinstance(parsed, dict):
            return SynthesizedComboOutput.model_validate(parsed)
        raw_text = getattr(response, "text", None)
        if isinstance(raw_text, str) and raw_text.strip():
            return SynthesizedComboOutput.model_validate_json(raw_text)
    except Exception as exc:
        logger.warning("Gemini combo synthesis fallback activated (%s: %s)", type(exc).__name__, exc)

    return _deterministic_combo_fallback(
        candidate, budget_tier_inr, veg_count, non_veg_count, leading_vibe
    )


async def run_yield_match(
    connector: SwiggyMcpConnector,
    room: dict[str, Any],
    members: list[dict[str, Any]],
    radius_km: float = 5.0,
) -> YieldMatchResult:
    """Execute end-to-end Dineout MCP discovery, yield scoring, LLM synthesis, and sealing."""
    room_id = str(room["id"])
    campus_id = str(room.get("campus_id") or "blr-koramangala")
    campus_lat = float(room["campus_lat"])
    campus_lng = float(room["campus_lng"])
    squad_size = int(room.get("squad_size") or max(2, len(members)))
    budget_tier_inr = int(room["budget_tier_inr"])
    default_vibe = str(room.get("vibe_tag") or "Chill Aesthetic Cafe")
    host_id = str(room["host_id"])
    excluded_ids = {str(v) for v in (room.get("excluded_venue_ids") or [])}

    raw_slot_time = str(room["slot_time"])
    slot_dt = datetime.fromisoformat(raw_slot_time.replace("Z", "+00:00"))
    if slot_dt.tzinfo is None:
        slot_dt = slot_dt.replace(tzinfo=timezone.utc)
    slot_date = slot_dt.strftime("%Y-%m-%d")

    veg_count, non_veg_count = compute_dietary_split(members)
    leading_vibe = compute_leading_vibe(members, host_id=host_id, default_vibe=default_vibe)

    # 1. Discover candidates, then 2. enrich them with slots + restaurant details
    async def find_eligible(source: SwiggyMcpConnector) -> list[CandidateEnrichment]:
        seen_ids: set[str] = set()
        restaurants = []
        inline_offers = []
        for search_query in ("cafe", "Bakery", "Continental"):
            batch, batch_offers = await search_restaurants_dineout(
                connector=source,
                lat=campus_lat,
                lng=campus_lng,
                radius_km=radius_km,
                query=search_query,
                room_id=room_id,
                campus_id=campus_id,
            )
            inline_offers.extend(batch_offers)
            for r in batch:
                if r.venue_id not in seen_ids:
                    seen_ids.add(r.venue_id)
                    restaurants.append(r)
            if any(
                r.rating >= 4.2 and r.distance_km <= radius_km and r.venue_id not in excluded_ids
                for r in restaurants
            ):
                break
        candidates = [
            r
            for r in restaurants
            if r.rating >= 4.2 and r.distance_km <= radius_km and r.venue_id not in excluded_ids
        ]
        if not candidates:
            raise NoEligibleVenuesError(
                f"No >=4.2★ afternoon venues found within {radius_km:g} km matching current exclusions."
            )

        enriched = await fetch_candidates_slots_and_details(
            connector=source,
            candidates=candidates,
            lat=campus_lat,
            lng=campus_lng,
            date_str=slot_date,
            party_size=squad_size,
            inline_offers=inline_offers,
            room_id=room_id,
            campus_id=campus_id,
            max_candidates=6,
        )
        eligible = [item for item in enriched if item.slots]
        if not eligible:
            raise NoEligibleVenuesError(
                "All nearby cafes are sold out for the requested 2:30 PM – 6:30 PM afternoon window."
            )
        return eligible

    try:
        eligible = await find_eligible(connector)
    except NoEligibleVenuesError:
        if not connector.settings.ENABLE_MCP_REPLAY_FALLBACK:
            raise
        # A rate limit mid-match can mix live venues with snapshot slots that do not
        # cover them. Replay the whole pipeline so venues and slots come from one source.
        eligible = await find_eligible(connector.replay_only())

    # 3. Rank by composite off-peak yield score
    scored = sorted(
        ((score_candidate(item, leading_vibe), item) for item in eligible),
        key=lambda pair: pair[0],
        reverse=True,
    )
    best_score, winner = scored[0]

    # 4. Synthesize fixed combo + initial clues via Gemini 2.5 Flash (with offline fallback)
    combo = await synthesize_mystery_combo(
        candidate=winner,
        budget_tier_inr=budget_tier_inr,
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        leading_vibe=leading_vibe,
    )

    # 5. Sanitize clues, jitter coordinates, and seal restaurant identity with AES-256-GCM
    safe_clues = sanitize_clues(
        raw_clues=combo.public_clues,
        venue_name=winner.restaurant.name,
        address=winner.restaurant.address,
        locality=winner.restaurant.locality,
        rating=winner.restaurant.rating,
        distance_km=winner.restaurant.distance_km,
        commute_minutes=winner.restaurant.commute_minutes,
        vibe_tag=leading_vibe,
        cuisines=winner.restaurant.cuisines,
    )

    exact_lat = winner.restaurant.lat if winner.restaurant.lat is not None else campus_lat
    exact_lng = winner.restaurant.lng if winner.restaurant.lng is not None else campus_lng
    blurred_zone = jitter_coordinates(exact_lat, exact_lng)
    reveal_at = compute_reveal_at(slot_dt, winner.restaurant.distance_km)
    mystery_token = generate_mystery_token()

    venue_secret_payload = {
        "venue_id": winner.restaurant.venue_id,
        "name": winner.restaurant.name,
        "rating": winner.restaurant.rating,
        "address": winner.restaurant.address or winner.restaurant.locality,
        "locality": winner.restaurant.locality,
        "lat": exact_lat,
        "lng": exact_lng,
        "distance_km": winner.restaurant.distance_km,
        "veg_combo_items": combo.veg_combo_items,
        "non_veg_combo_items": combo.non_veg_combo_items,
        "estimated_retail_value_inr": combo.estimated_retail_value_inr,
        "offer_id": winner.offers[0].offer_id if winner.offers else None,
    }
    encrypted_payload = encrypt_venue_payload(venue_secret_payload)

    masked_view = MaskedMatchView(
        mystery_token=mystery_token,
        is_revealed=False,
        reveal_at=reveal_at.isoformat(),
        clues=safe_clues,
        cuisine_tags=combo.cuisine_highlight_tags or winner.restaurant.cuisines[:3],
        estimated_retail_value_inr=combo.estimated_retail_value_inr,
        blurred_zone=blurred_zone,
    )

    return YieldMatchResult(
        matched_venue_id=winner.restaurant.venue_id,
        mystery_token=mystery_token,
        encrypted_venue_payload=encrypted_payload,
        public_clues=safe_clues,
        blurred_zone=blurred_zone,
        reveal_at=reveal_at,
        masked_view=masked_view,
        veg_count=veg_count,
        non_veg_count=non_veg_count,
        leading_vibe=leading_vibe,
        yield_score=best_score,
    )
