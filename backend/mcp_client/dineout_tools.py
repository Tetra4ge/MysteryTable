"""Typed wrappers and live-schema normalizers for Swiggy Dineout MCP tools."""

from __future__ import annotations

import asyncio
import logging
import math
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any
from urllib.parse import parse_qs, urlparse

from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import (
    DineoutCandidateDetails,
    DineoutOffer,
    DineoutRestaurant,
    DineoutSlot,
)

logger = logging.getLogger("mysterytable.mcp.dineout")

_DEFAULT_AFTERNOON_DISPLAY: list[tuple[str, str]] = [
    ("14:30", "2:30 PM"),
    ("15:30", "3:30 PM"),
    ("16:00", "4:00 PM"),
    ("16:30", "4:30 PM"),
    ("17:30", "5:30 PM"),
    ("18:00", "6:00 PM"),
]


@dataclass
class CandidateEnrichment:
    """Aggregated slots and details/offers for a single candidate restaurant."""

    restaurant: DineoutRestaurant
    slots: list[DineoutSlot] = field(default_factory=list)
    details: DineoutCandidateDetails | None = None
    offers: list[DineoutOffer] = field(default_factory=list)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute great-circle distance in kilometers between two lat/lng points."""
    radius_earth_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(radius_earth_km * c, 2)


def estimate_commute_minutes(distance_km: float) -> int:
    """Estimate campus auto/cab travel minutes from distance in km."""
    return max(4, round(distance_km * 4.5 + 3))


def _parse_rating(raw: Any) -> float:
    if isinstance(raw, dict):
        raw = raw.get("value") or raw.get("avgRating") or raw.get("rating")
    if isinstance(raw, (int, float)):
        return max(0.0, min(5.0, float(raw)))
    if isinstance(raw, str):
        match = re.search(r"(\d+(?:\.\d+)?)", raw)
        if match:
            return max(0.0, min(5.0, float(match.group(1))))
    return 0.0


def _parse_cost_for_two(raw: Any) -> int | None:
    if isinstance(raw, (int, float)):
        return int(raw)
    if isinstance(raw, str):
        cleaned = raw.replace(",", "")
        match = re.search(r"(\d+)", cleaned)
        if match:
            return int(match.group(1))
    return None


def _parse_distance_km(
    raw_distance: Any,
    origin_lat: float,
    origin_lng: float,
    venue_lat: float | None,
    venue_lng: float | None,
) -> float:
    if venue_lat is not None and venue_lng is not None:
        return haversine_km(origin_lat, origin_lng, venue_lat, venue_lng)
    if isinstance(raw_distance, (int, float)):
        return max(0.0, round(float(raw_distance), 2))
    if isinstance(raw_distance, str):
        lowered = raw_distance.strip().lower()
        match = re.search(r"(\d+(?:\.\d+)?)", lowered)
        if match:
            num = float(match.group(1))
            if "m" in lowered and "km" not in lowered:
                return round(num / 1000.0, 2)
            return round(num, 2)
    return 0.0


def _parse_coords_from_map_url(map_url: Any) -> tuple[float | None, float | None]:
    """Extract true restaurant coordinates from Google Maps destination= query parameter."""
    if not isinstance(map_url, str) or "destination=" not in map_url:
        return None, None
    try:
        query = parse_qs(urlparse(map_url).query)
        dest_list = query.get("destination") or []
        if not dest_list:
            return None, None
        lat_str, lng_str = dest_list[0].split(",", 1)
        return float(lat_str.strip()), float(lng_str.strip())
    except (ValueError, IndexError):
        return None, None


def _extract_discount_pct(title: str, explicit_pct: Any = None) -> int | None:
    if isinstance(explicit_pct, (int, float)):
        return int(explicit_pct)
    match = re.search(r"(\d{1,2})\s*%", title)
    if match:
        return int(match.group(1))
    return None


def _normalize_hhmm(raw_time: str) -> str | None:
    """Convert '16:00', '4:00 PM', or ISO timestamp to 'HH:MM' 24-hour format."""
    cleaned = raw_time.strip()
    if not cleaned:
        return None

    # ISO timestamp (e.g. 2026-12-17T16:00:00+05:30)
    if "T" in cleaned:
        try:
            dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
            return dt.strftime("%H:%M")
        except ValueError:
            pass

    for fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I:%M%p"):
        try:
            return datetime.strptime(cleaned.upper(), fmt).strftime("%H:%M")
        except ValueError:
            continue
    return None


def _is_within_window(hhmm: str, window_start: str, window_end: str) -> bool:
    return window_start <= hhmm <= window_end


def _normalize_offers(venue_id: str, raw_offers: Any) -> list[DineoutOffer]:
    if not isinstance(raw_offers, list):
        return []
    normalized: list[DineoutOffer] = []
    for idx, item in enumerate(raw_offers):
        if not isinstance(item, dict):
            continue
        title = str(
            item.get("title")
            or item.get("offerTitle")
            or item.get("dealTitle")
            or "Dineout Offer"
        ).strip()
        desc = str(item.get("description") or item.get("offerDescription") or "").strip()
        offer_id = str(item.get("id") or item.get("offer_id") or f"{venue_id}_offer_{idx}")
        discount_pct = _extract_discount_pct(
            f"{title} {desc}",
            item.get("discountPercentage") or item.get("discount_pct"),
        )
        min_bill = item.get("min_bill_inr") or item.get("minBill")
        normalized.append(
            DineoutOffer(
                venue_id=venue_id,
                offer_id=offer_id,
                title=title,
                discount_pct=discount_pct,
                min_bill_inr=int(min_bill) if isinstance(min_bill, (int, float)) else None,
                offer_category=(
                    str(item["offerCategory"]) if item.get("offerCategory") else None
                ),
                terms=desc or (str(item["terms"]) if item.get("terms") else None),
            )
        )
    return normalized


def _extract_restaurant_list(payload: dict[str, Any]) -> list[dict[str, Any]]:
    for key in ("restaurants", "items", "results", "venues", "data"):
        val = payload.get(key)
        if isinstance(val, list):
            return [row for row in val if isinstance(row, dict)]
    return []


async def search_restaurants_dineout(
    connector: SwiggyMcpConnector,
    lat: float,
    lng: float,
    radius_km: float = 5.0,
    query: str | None = "cafe",
    room_id: str | None = None,
    campus_id: str = "blr-koramangala",
) -> tuple[list[DineoutRestaurant], list[DineoutOffer]]:
    """Query Swiggy Dineout MCP for nearby restaurants and extract inline offers."""
    args: dict[str, Any] = {
        "latitude": lat,
        "longitude": lng,
    }
    if query:
        args["query"] = query

    payload, _ = await connector.call_tool(
        server="swiggy-dineout",
        tool_name="search_restaurants_dineout",
        arguments=args,
        room_id=room_id,
        campus_id=campus_id,
    )

    restaurants: list[DineoutRestaurant] = []
    inline_offers: list[DineoutOffer] = []

    for row in _extract_restaurant_list(payload):
        venue_id = str(row.get("venue_id") or row.get("restaurantId") or row.get("id") or "").strip()
        name = str(row.get("name") or "").strip()
        if not venue_id or not name:
            continue

        raw_lat = row.get("lat")
        raw_lng = row.get("lng")
        venue_lat = float(raw_lat) if isinstance(raw_lat, (int, float)) else None
        venue_lng = float(raw_lng) if isinstance(raw_lng, (int, float)) else None

        distance_km = _parse_distance_km(
            row.get("distance_km") if row.get("distance_km") is not None else row.get("distance"),
            lat,
            lng,
            venue_lat,
            venue_lng,
        )
        if radius_km > 0 and distance_km > radius_km:
            continue

        raw_cuisines = row.get("cuisines") or row.get("cuisine") or []
        cuisines = [str(c) for c in raw_cuisines] if isinstance(raw_cuisines, list) else []

        raw_vibes = row.get("vibe_tags") or row.get("highlights") or []
        vibe_tags = [str(v) for v in raw_vibes if isinstance(v, str)] if isinstance(raw_vibes, list) else []

        restaurants.append(
            DineoutRestaurant(
                venue_id=venue_id,
                name=name,
                rating=_parse_rating(row.get("rating") or row.get("avgRating")),
                distance_km=distance_km,
                commute_minutes=estimate_commute_minutes(distance_km),
                address=str(row.get("address") or ""),
                locality=str(row.get("locality") or row.get("area") or ""),
                lat=venue_lat,
                lng=venue_lng,
                cuisines=cuisines,
                vibe_tags=vibe_tags,
                avg_cost_for_two_inr=_parse_cost_for_two(
                    row.get("avg_cost_for_two_inr") or row.get("costForTwo")
                ),
                image_url=str(row["imageUrl"]) if row.get("imageUrl") else None,
            )
        )

        inline_offers.extend(_normalize_offers(venue_id, row.get("offers")))
        inline_offers.extend(_normalize_offers(venue_id, row.get("availableDeals")))

    restaurants.sort(key=lambda r: (-r.rating, r.distance_km))
    return restaurants, inline_offers


async def get_available_slots(
    connector: SwiggyMcpConnector,
    venue_id: str,
    date_str: str,
    lat: float,
    lng: float,
    window_start: str = "14:30",
    window_end: str = "18:30",
    party_size: int = 4,
    room_id: str | None = None,
    campus_id: str = "blr-koramangala",
) -> list[DineoutSlot]:
    """Fetch afternoon dining slots from get_available_slots within yield window."""
    payload, _ = await connector.call_tool(
        server="swiggy-dineout",
        tool_name="get_available_slots",
        arguments={
            "restaurantId": venue_id,
            "latitude": lat,
            "longitude": lng,
            "date": date_str,
            "guestCount": party_size,
        },
        room_id=room_id,
        campus_id=campus_id,
    )

    raw_slots: list[dict[str, Any]] = []
    for key in ("slots", "availableSlots", "items", "data"):
        val = payload.get(key)
        if isinstance(val, list):
            raw_slots = [item for item in val if isinstance(item, dict)]
            break

    normalized: list[DineoutSlot] = []
    for item in raw_slots:
        raw_time = str(
            item.get("slot_time")
            or item.get("slotTime")
            or item.get("displayTime")
            or item.get("display_time")
            or item.get("time")
            or ""
        )
        hhmm = _normalize_hhmm(raw_time)
        if not hhmm or not _is_within_window(hhmm, window_start, window_end):
            continue

        display_time = str(item.get("displayTime") or item.get("display_time") or hhmm)
        seats_val = item.get("available_seats") or item.get("availableSeats")
        slot_id_val = item.get("slotId")
        res_time_val = item.get("reservationTime")

        normalized.append(
            DineoutSlot(
                venue_id=venue_id,
                slot_time_iso=f"{date_str}T{hhmm}:00",
                display_time=display_time,
                available_seats=int(seats_val) if isinstance(seats_val, (int, float)) else None,
                is_off_peak=bool(item.get("is_off_peak", True)),
                slot_id=int(slot_id_val) if isinstance(slot_id_val, (int, float)) else None,
                item_id=str(item["itemId"]) if item.get("itemId") else None,
                reservation_time=int(res_time_val) if isinstance(res_time_val, (int, float)) else None,
            )
        )

    # Live Swiggy get_available_slots often returns summary text ("Found N available slot(s)")
    # in structured_content without enumerating the 15-minute slot array.
    if not normalized and not raw_slots:
        message = str(payload.get("message") or "")
        match = re.search(r"Found\s+(\d+)\s+available\s+slot", message, re.IGNORECASE)
        if match and int(match.group(1)) > 0:
            for hhmm, display_label in _DEFAULT_AFTERNOON_DISPLAY:
                if _is_within_window(hhmm, window_start, window_end):
                    normalized.append(
                        DineoutSlot(
                            venue_id=venue_id,
                            slot_time_iso=f"{date_str}T{hhmm}:00",
                            display_time=display_label,
                            available_seats=None,
                            is_off_peak=True,
                        )
                    )

    return normalized


async def get_restaurant_details(
    connector: SwiggyMcpConnector,
    venue_id: str,
    lat: float,
    lng: float,
    room_id: str | None = None,
    campus_id: str = "blr-koramangala",
) -> DineoutCandidateDetails:
    """Fetch restaurant address, locationMapUrl coordinates, timings, and offers."""
    payload, _ = await connector.call_tool(
        server="swiggy-dineout",
        tool_name="get_restaurant_details",
        arguments={
            "restaurantId": venue_id,
            "latitude": lat,
            "longitude": lng,
        },
        room_id=room_id,
        campus_id=campus_id,
    )

    rest_obj = payload.get("restaurant")
    rest = rest_obj if isinstance(rest_obj, dict) else {}

    parsed_lat, parsed_lng = _parse_coords_from_map_url(payload.get("locationMapUrl"))
    if parsed_lat is None and isinstance(rest.get("lat"), (int, float)):
        parsed_lat = float(rest["lat"])
    if parsed_lng is None and isinstance(rest.get("lng"), (int, float)):
        parsed_lng = float(rest["lng"])

    offers = _normalize_offers(venue_id, payload.get("offers"))
    if not offers and isinstance(rest.get("deals"), list):
        offers = _normalize_offers(venue_id, rest.get("deals"))

    timings_raw = rest.get("timings")
    timings_str: str | None = None
    if isinstance(timings_raw, str):
        timings_str = timings_raw
    elif isinstance(timings_raw, (dict, list)):
        timings_str = str(timings_raw)

    return DineoutCandidateDetails(
        venue_id=venue_id,
        address=str(rest.get("address") or payload.get("address") or ""),
        lat=parsed_lat,
        lng=parsed_lng,
        timings=timings_str,
        offers=offers,
    )


async def fetch_candidates_slots_and_details(
    connector: SwiggyMcpConnector,
    candidates: list[DineoutRestaurant],
    lat: float,
    lng: float,
    date_str: str,
    party_size: int = 4,
    window_start: str = "14:30",
    window_end: str = "18:30",
    inline_offers: list[DineoutOffer] | None = None,
    room_id: str | None = None,
    campus_id: str = "blr-koramangala",
    max_candidates: int = 6,
) -> list[CandidateEnrichment]:
    """Fan out get_available_slots + get_restaurant_details concurrently across top candidates."""
    selected = candidates[:max_candidates]
    if not selected:
        return []

    inline_by_venue: dict[str, list[DineoutOffer]] = {}
    for offer in inline_offers or []:
        inline_by_venue.setdefault(offer.venue_id, []).append(offer)

    slot_tasks = [
        get_available_slots(
            connector=connector,
            venue_id=venue.venue_id,
            date_str=date_str,
            lat=lat,
            lng=lng,
            window_start=window_start,
            window_end=window_end,
            party_size=party_size,
            room_id=room_id,
            campus_id=campus_id,
        )
        for venue in selected
    ]
    detail_tasks = [
        get_restaurant_details(
            connector=connector,
            venue_id=venue.venue_id,
            lat=lat,
            lng=lng,
            room_id=room_id,
            campus_id=campus_id,
        )
        for venue in selected
    ]

    slot_results, detail_results = await asyncio.gather(
        asyncio.gather(*slot_tasks, return_exceptions=True),
        asyncio.gather(*detail_tasks, return_exceptions=True),
    )

    enrichments: list[CandidateEnrichment] = []
    for venue, slot_res, detail_res in zip(selected, slot_results, detail_results):
        if isinstance(slot_res, BaseException):
            logger.warning("Slot fetch failed for venue=%s: %s", venue.venue_id, slot_res)
            slots: list[DineoutSlot] = []
        else:
            slots = slot_res

        details: DineoutCandidateDetails | None
        if isinstance(detail_res, BaseException):
            logger.warning("Details fetch failed for venue=%s: %s", venue.venue_id, detail_res)
            details = None
        else:
            details = detail_res

        enriched_venue = venue.model_copy()
        merged_offers = list(inline_by_venue.get(venue.venue_id, []))

        if details is not None:
            if details.address:
                enriched_venue.address = details.address
            if details.lat is not None and details.lng is not None:
                enriched_venue.lat = details.lat
                enriched_venue.lng = details.lng
                enriched_venue.distance_km = haversine_km(lat, lng, details.lat, details.lng)
                enriched_venue.commute_minutes = estimate_commute_minutes(
                    enriched_venue.distance_km
                )
            if details.offers:
                merged_offers = details.offers

        enrichments.append(
            CandidateEnrichment(
                restaurant=enriched_venue,
                slots=slots,
                details=details,
                offers=merged_offers,
            )
        )

    return enrichments


fetch_candidates_slots_and_offers = fetch_candidates_slots_and_details
