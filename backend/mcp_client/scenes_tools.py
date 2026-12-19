"""Typed wrapper and live-schema normalizer for Swiggy Scenes MCP tools."""

from __future__ import annotations

import logging
import re
from datetime import date, datetime
from typing import Any

from mcp_client.dineout_tools import haversine_km
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import ScenesEvent

logger = logging.getLogger("mysterytable.mcp.scenes")


def _parse_price_inr(raw_price: Any) -> int | None:
    """Parse integer rupee price from numbers or strings like 'Starts at ₹499'."""
    if isinstance(raw_price, (int, float)):
        return max(0, int(raw_price))
    if isinstance(raw_price, str):
        lowered = raw_price.strip().lower()
        if "free" in lowered:
            return 0
        match = re.search(r"(\d+)", lowered.replace(",", ""))
        if match:
            return int(match.group(1))
    return None


def _infer_category(title: str, explicit_category: Any = None) -> str:
    """Use explicit category or infer a student-friendly event tag from title."""
    if isinstance(explicit_category, str) and explicit_category.strip():
        return explicit_category.strip()
    lowered = title.lower()
    if "open mic" in lowered or "open-mic" in lowered:
        return "Open Mic"
    if "comedy" in lowered or "standup" in lowered or "stand-up" in lowered:
        return "Comedy Gig"
    if "screening" in lowered or "film" in lowered or "cinema" in lowered:
        return "Screening"
    if any(kw in lowered for kw in ("live", "acoustic", "concert", "music", "dj", "gig")):
        return "Live Music"
    return "Live Event"


def runs_on(date_label: str, on: date) -> bool | None:
    """Whether a Scenes date label covers `on`; None when the label cannot be read.

    Swiggy sends labels without a year, such as "Sat, 19 Dec" or "Fri, 18 Dec onwards".
    """
    match = re.search(r"(\d{1,2})\s+([A-Za-z]{3})", date_label)
    if not match:
        return None
    try:
        start = datetime.strptime(f"{match[1]} {match[2]} {on.year}", "%d %b %Y").date()
    except ValueError:
        return None
    if "onwards" not in date_label.lower():
        return start == on
    # A start date far ahead of the reservation belongs to the previous year.
    if (start - on).days > 180:
        start = start.replace(year=on.year - 1)
    return start <= on


def _extract_events_list(payload: dict[str, Any]) -> list[dict[str, Any]]:
    for key in ("events", "items", "results", "data"):
        val = payload.get(key)
        if isinstance(val, list):
            return [row for row in val if isinstance(row, dict)]
    return []


def _normalize_event_row(
    row: dict[str, Any],
    cafe_lat: float,
    cafe_lng: float,
) -> ScenesEvent | None:
    event_id = str(row.get("eventId") or row.get("event_id") or row.get("id") or "").strip()
    title = str(row.get("eventName") or row.get("title") or row.get("name") or "").strip()
    if not event_id or not title:
        return None

    raw_lat = row.get("lat") if row.get("lat") is not None else row.get("latitude")
    raw_lng = row.get("lng") if row.get("lng") is not None else row.get("longitude")
    ev_lat = float(raw_lat) if isinstance(raw_lat, (int, float)) else None
    ev_lng = float(raw_lng) if isinstance(raw_lng, (int, float)) else None

    distance_km: float | None = None
    if ev_lat is not None and ev_lng is not None:
        distance_km = haversine_km(cafe_lat, cafe_lng, ev_lat, ev_lng)
    elif isinstance(row.get("distance_from_cafe_km"), (int, float)):
        distance_km = round(float(row["distance_from_cafe_km"]), 2)

    area = str(row.get("area") or row.get("locality") or "").strip()
    address = str(
        row.get("formattedAddress") or row.get("address") or area
    ).strip()

    start_time_display = str(
        row.get("start_time_display")
        or row.get("upcomingDate")
        or row.get("date")
        or ""
    ).strip()

    raw_price = row.get("price_inr") if row.get("price_inr") is not None else row.get("price")

    return ScenesEvent(
        event_id=event_id,
        title=title,
        category=_infer_category(title, row.get("category") or row.get("genre")),
        venue_name=str(row.get("venueName") or row.get("venue_name") or "").strip(),
        area=area,
        address=address,
        lat=ev_lat,
        lng=ev_lng,
        distance_from_cafe_km=distance_km,
        start_time_display=start_time_display,
        price_inr=_parse_price_inr(raw_price),
        booking_url=str(row["booking_url"]) if row.get("booking_url") else "https://www.swiggy.com/scenes",
    )


async def discover_nearby_events(
    connector: SwiggyMcpConnector,
    lat: float,
    lng: float,
    radius_km: float = 5.0,
    room_id: str | None = None,
    campus_id: str = "blr-koramangala",
    enrich_top_event: bool = True,
    on_date: date | None = None,
    locality: str = "",
) -> list[ScenesEvent]:
    """Query Swiggy Scenes MCP around the revealed cafe and sort by proximity & affordability."""
    payload, _ = await connector.call_tool(
        server="swiggy-scenes",
        tool_name="discover_events",
        arguments={"latitude": lat, "longitude": lng},
        room_id=room_id,
        campus_id=campus_id,
    )

    events: list[ScenesEvent] = []
    for row in _extract_events_list(payload):
        ev = _normalize_event_row(row, cafe_lat=lat, cafe_lng=lng)
        if ev is None:
            continue
        if on_date is not None and runs_on(ev.start_time_display, on_date) is False:
            continue
        events.append(ev)

    # Keep to the radius, but fall back to the closest matches rather than showing nothing.
    nearby = [
        e
        for e in events
        if radius_km <= 0 or e.distance_from_cafe_km is None or e.distance_from_cafe_km <= radius_km
    ]
    events = nearby or events

    def elsewhere(event: ScenesEvent) -> bool:
        area = event.area.lower()
        return not (area and locality and (area in locality.lower() or locality.lower() in area))

    # Sort by cafe proximity (closest ascending), same locality, then student-friendly price.
    # Swiggy often sends no event coordinates, so the locality is the only proximity signal.
    events.sort(
        key=lambda e: (
            # Events with a readable date outrank ones we could not check.
            on_date is not None and runs_on(e.start_time_display, on_date) is None,
            e.distance_from_cafe_km is None,
            e.distance_from_cafe_km if e.distance_from_cafe_km is not None else float("inf"),
            elsewhere(e),
            e.price_inr if e.price_inr is not None else 999_999,
        )
    )

    # Enrich the top candidate via get_event_details when available (adds formattedAddress/upcomingDate)
    if enrich_top_event and events:
        top = events[0]
        try:
            detail_payload, _ = await connector.call_tool(
                server="swiggy-scenes",
                tool_name="get_event_details",
                arguments={"eventId": top.event_id, "latitude": lat, "longitude": lng},
                room_id=room_id,
                campus_id=campus_id,
            )
            if isinstance(detail_payload, dict):
                formatted_addr = detail_payload.get("formattedAddress")
                if isinstance(formatted_addr, str) and formatted_addr.strip():
                    top.address = formatted_addr.strip()
                upcoming = detail_payload.get("upcomingDate")
                if isinstance(upcoming, str) and upcoming.strip():
                    top.start_time_display = upcoming.strip()
                venue_name = detail_payload.get("venueName")
                if isinstance(venue_name, str) and venue_name.strip():
                    top.venue_name = venue_name.strip()
        except Exception as exc:
            logger.debug("Optional get_event_details enrichment skipped: %s", exc)

    return events
