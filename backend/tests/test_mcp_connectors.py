"""Unit & integration tests for Phase 3 Swiggy MCP connectors and trace logger."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from core.config import Settings
from mcp_client.dineout_tools import (
    fetch_candidates_slots_and_details,
    search_restaurants_dineout,
)
from mcp_client.scenes_tools import discover_nearby_events
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import DineoutRestaurant, McpToolExecution
from services.trace_logger import get_room_traces, record_mcp_trace


def _make_settings(**overrides: Any) -> Settings:
    defaults: dict[str, Any] = {
        "SUPABASE_URL": "https://example.supabase.co",
        "SUPABASE_SERVICE_ROLE_KEY": "service-role-test-key",
        "SWIGGY_MCP_TRANSPORT": "streamable_http",
        "SWIGGY_DINEOUT_MCP_URL": "https://mcp.swiggy.com/dineout",
        "SWIGGY_SCENES_MCP_URL": "https://mcp.swiggy.com/scenes",
        "SWIGGY_MCP_AUTH_TOKEN": "tok_test_123",
        "ENABLE_MCP_REPLAY_FALLBACK": True,
    }
    defaults.update(overrides)
    return Settings(**defaults)


def _fake_session_ctx(call_tool_side_effect: Any):
    session = MagicMock()
    session.call_tool = AsyncMock(side_effect=call_tool_side_effect)

    class _Ctx:
        async def __aenter__(self):
            return session

        async def __aexit__(self, *_args: Any) -> bool:
            return False

    return _Ctx()


@pytest.mark.asyncio
async def test_dineout_search_normalizes_live_swiggy_payload() -> None:
    live_payload = {
        "restaurants": [
            {
                "id": "1450311",
                "name": "Baci Baci Osteria",
                "cuisine": ["Italian", "Cafe"],
                "locality": "Koramangala 4th Block",
                "rating": {"value": "4.7", "count": 42},
                "costForTwo": "₹1,200 for two",
                "distance": "1.4 km",
                "offers": [{"offerTitle": "Flat 25% off", "offerDescription": "Afternoon"}],
                "availableDeals": [],
            },
            {
                "id": "9999999",
                "name": "Far Away Bistro",
                "cuisine": ["Cafe"],
                "locality": "Whitefield",
                "rating": {"value": "4.8", "count": 10},
                "costForTwo": "₹900 for two",
                "distance": "8.2 km",
                "offers": [],
            },
        ]
    }
    fake_result = SimpleNamespace(
        structured_content=live_payload,
        content=[],
        is_error=False,
    )
    connector = SwiggyMcpConnector(settings=_make_settings())

    with patch(
        "mcp_client.swiggy_connector.open_mcp_session",
        return_value=_fake_session_ctx(lambda *_a, **_kw: fake_result),
    ):
        restaurants, offers = await search_restaurants_dineout(
            connector=connector,
            lat=12.9352,
            lng=77.6245,
            radius_km=5.0,
        )

    assert len(restaurants) == 1
    cafe = restaurants[0]
    assert cafe.venue_id == "1450311"
    assert cafe.rating == 4.7
    assert cafe.avg_cost_for_two_inr == 1200
    assert cafe.distance_km == 1.4
    assert cafe.commute_minutes == 9
    assert len(offers) == 1
    assert offers[0].discount_pct == 25


@pytest.mark.asyncio
async def test_parallel_slots_and_details_survives_partial_failure() -> None:
    candidates = [
        DineoutRestaurant(
            venue_id=f"v{i}",
            name=f"Cafe {i}",
            rating=4.5,
            distance_km=1.0 + i * 0.3,
        )
        for i in range(1, 6)
    ]

    async def fake_call_tool(
        server: str,
        tool_name: str,
        arguments: dict[str, Any],
        **_kwargs: Any,
    ) -> tuple[dict[str, Any], McpToolExecution]:
        vid = str(arguments["restaurantId"])
        if vid == "v3":
            raise RuntimeError("Upstream 502 for v3")

        if tool_name == "get_available_slots":
            payload: dict[str, Any] = {
                "slots": [
                    {"displayTime": "3:30 PM", "availableSeats": 8},
                    {"displayTime": "8:30 PM", "availableSeats": 10},  # peak dinner excluded
                ]
            }
        else:
            payload = {
                "restaurant": {"address": f"{vid} Street, Koramangala"},
                "locationMapUrl": "https://www.google.com/maps/dir/?api=1&origin=12.9352,77.6245&destination=12.9370,77.6280",
                "offers": [{"title": "Flat 30% off afternoon", "discountPercentage": 30}],
            }

        exec_meta = McpToolExecution(
            mcp_server="swiggy-dineout",
            tool_name=tool_name,
            request_payload=arguments,
            response_payload=payload,
            latency_ms=25,
            is_cached_replay=False,
        )
        return payload, exec_meta

    connector = SwiggyMcpConnector(settings=_make_settings())

    with patch.object(connector, "call_tool", new=AsyncMock(side_effect=fake_call_tool)):
        enriched = await fetch_candidates_slots_and_details(
            connector=connector,
            candidates=candidates,
            lat=12.9352,
            lng=77.6245,
            date_str="2026-12-17",
            max_candidates=5,
        )

    assert len(enriched) == 5
    failed = next(item for item in enriched if item.restaurant.venue_id == "v3")
    assert failed.slots == []
    assert failed.details is None

    succeeded = [item for item in enriched if item.restaurant.venue_id != "v3"]
    assert len(succeeded) == 4
    for item in succeeded:
        assert len(item.slots) == 1
        assert item.slots[0].display_time == "3:30 PM"
        assert item.restaurant.lat == pytest.approx(12.9370)
        assert item.restaurant.lng == pytest.approx(77.6280)
        assert item.offers[0].discount_pct == 30


@pytest.mark.asyncio
async def test_timeout_triggers_snapshot_replay_fallback() -> None:
    connector = SwiggyMcpConnector(settings=_make_settings(ENABLE_MCP_REPLAY_FALLBACK=True))

    class TimeoutCtx:
        async def __aenter__(self):
            raise TimeoutError("Simulated MCP timeout")

        async def __aexit__(self, *_args: Any) -> bool:
            return False

    with patch("mcp_client.swiggy_connector.open_mcp_session", return_value=TimeoutCtx()):
        payload, exec_meta = await connector.call_tool(
            server="swiggy-dineout",
            tool_name="search_restaurants_dineout",
            arguments={"latitude": 12.9352, "longitude": 77.6245},
            campus_id="blr-koramangala",
        )

    assert exec_meta.is_cached_replay is True
    assert exec_meta.fallback_reason is not None and "TimeoutError" in exec_meta.fallback_reason
    assert len(payload.get("restaurants", [])) > 0

    strict_connector = SwiggyMcpConnector(settings=_make_settings(ENABLE_MCP_REPLAY_FALLBACK=False))
    with patch("mcp_client.swiggy_connector.open_mcp_session", return_value=TimeoutCtx()):
        with pytest.raises(TimeoutError):
            await strict_connector.call_tool(
                server="swiggy-dineout",
                tool_name="search_restaurants_dineout",
                arguments={"latitude": 12.9352, "longitude": 77.6245},
            )


@pytest.mark.asyncio
async def test_scenes_discover_nearby_events_sorts_by_distance_and_enriches() -> None:
    discover_payload = {
        "events": [
            {
                "eventId": "ev_far_in_range",
                "eventName": "Comedy Night Koramangala",
                "venueName": "Loft Studio",
                "area": "Koramangala 5th Block",
                "lat": 12.9480,
                "lng": 77.6400,
                "date": "Thu, 17 Dec",
                "price": "Starts at ₹299",
            },
            {
                "eventId": "ev_out_of_range",
                "eventName": "Airport Mega Concert",
                "venueName": "Arena",
                "area": "Yelahanka",
                "lat": 13.1000,
                "lng": 77.6000,
                "date": "Thu, 17 Dec",
                "price": "Starts at ₹1,999",
            },
            {
                "eventId": "ev_closest",
                "eventName": "Indie Acoustic Sunset Open-Mic",
                "venueName": "Atta Galatta",
                "area": "Koramangala 4th Block",
                "lat": 12.9360,
                "lng": 77.6270,
                "date": "Thu, 17 Dec",
                "price": "Starts at ₹149",
            },
            {
                "eventId": "ev_unlocated",
                "eventName": "Vinyl Film Screening",
                "venueName": "Courtyard",
                "area": "Indiranagar",
                "date": "Fri, 18 Dec",
                "price": "Free",
            },
        ]
    }
    detail_payload = {
        "eventId": "ev_closest",
        "venueName": "Atta Galatta Rooftop",
        "formattedAddress": "80 Feet Rd, Koramangala 4th Block, Bengaluru",
        "upcomingDate": "Thu, 17 Dec, 6:30 PM",
    }

    async def fake_scenes_call(
        server: str,
        tool_name: str,
        arguments: dict[str, Any],
        **_kwargs: Any,
    ) -> tuple[dict[str, Any], McpToolExecution]:
        payload = discover_payload if tool_name == "discover_events" else detail_payload
        return payload, McpToolExecution(
            mcp_server="swiggy-scenes",
            tool_name=tool_name,
            request_payload=arguments,
            response_payload=payload,
            latency_ms=30,
            is_cached_replay=False,
        )

    connector = SwiggyMcpConnector(settings=_make_settings())

    with patch.object(connector, "call_tool", new=AsyncMock(side_effect=fake_scenes_call)):
        events = await discover_nearby_events(
            connector=connector,
            lat=12.9352,
            lng=77.6245,
            radius_km=5.0,
            enrich_top_event=True,
        )

    assert [e.event_id for e in events] == ["ev_closest", "ev_far_in_range", "ev_unlocated"]
    assert events[0].category == "Open Mic"
    assert events[0].price_inr == 149
    assert events[0].address == "80 Feet Rd, Koramangala 4th Block, Bengaluru"
    assert events[0].start_time_display == "Thu, 17 Dec, 6:30 PM"
    assert events[0].distance_from_cafe_km is not None
    assert events[1].distance_from_cafe_km is not None
    assert events[0].distance_from_cafe_km < events[1].distance_from_cafe_km
    assert events[2].price_inr == 0


@pytest.mark.asyncio
async def test_trace_logger_records_and_summarizes_without_crashing_on_db_error() -> None:
    stored_rows: list[dict[str, Any]] = []

    class FakeTraceTable:
        def insert(self, row: dict[str, Any]):
            stored_rows.append(row)
            return self

        def select(self, *_args: Any):
            return self

        def eq(self, *_args: Any):
            return self

        def order(self, *_args: Any, **_kwargs: Any):
            return self

        def execute(self):
            return SimpleNamespace(
                data=[
                    {
                        **row,
                        "id": f"trace_{idx}",
                        "created_at": f"2026-12-17T19:15:0{idx}Z",
                    }
                    for idx, row in enumerate(stored_rows, start=1)
                ]
            )

    fake_admin = MagicMock()
    fake_admin.table.return_value = FakeTraceTable()

    with (
        patch("services.trace_logger.settings", _make_settings()),
        patch("services.trace_logger.get_supabase_admin", return_value=fake_admin),
    ):
        await record_mcp_trace(
            "room-uuid-42",
            McpToolExecution(
                mcp_server="swiggy-dineout",
                tool_name="search_restaurants_dineout",
                request_payload={"latitude": 12.9352},
                response_payload={"restaurants": []},
                latency_ms=110,
                is_cached_replay=False,
            ),
        )
        await record_mcp_trace(
            "room-uuid-42",
            McpToolExecution(
                mcp_server="swiggy-scenes",
                tool_name="discover_events",
                request_payload={"latitude": 12.9352},
                response_payload={"events": []},
                latency_ms=45,
                is_cached_replay=True,
                fallback_reason="TimeoutError: timed out",
            ),
        )

        bundle = await get_room_traces("room-uuid-42")

    assert bundle["total_calls"] == 2
    assert bundle["total_latency_ms"] == 155
    assert bundle["live_calls_count"] == 1
    assert bundle["replay_calls_count"] == 1
    assert bundle["steps"][0]["step_index"] == 1
    assert bundle["steps"][1]["response_payload"]["_fallback_reason"] == "TimeoutError: timed out"

    # Simulate DB failure on write — must never propagate an exception
    broken_admin = MagicMock()
    broken_admin.table.side_effect = RuntimeError("Supabase unreachable")
    with (
        patch("services.trace_logger.settings", _make_settings()),
        patch("services.trace_logger.get_supabase_admin", return_value=broken_admin),
    ):
        await record_mcp_trace(
            "room-uuid-42",
            McpToolExecution(
                mcp_server="swiggy-dineout",
                tool_name="get_available_slots",
                request_payload={},
                response_payload={},
                latency_ms=10,
            ),
        )
