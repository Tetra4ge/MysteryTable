"""PRD rules: replay consistency, yield days, radius retry, squad resize, Scenes pick."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from core.config import Settings, settings
from mcp_client.scenes_tools import discover_nearby_events
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import StudentProfileOut
from routers import squads
from services.yield_matcher import is_yield_day, run_yield_match
from tests.test_mcp_connectors import _fake_session_ctx, _make_settings

HOST = StudentProfileOut(
    id="host",
    email="student.a@campus.ac.in",
    display_name="A",
    college_domain="campus.ac.in",
    campus_id="blr-koramangala",
    is_verified=True,
    monthly_rerolls_remaining=1,
    dinecash_balance_inr=0,
)


def _room(**overrides: Any) -> dict[str, Any]:
    room = {
        "id": "room-1",
        "room_code": "MYST-TEST",
        "host_id": "host",
        "status": "LOBBY_OPEN",
        "campus_id": "blr-koramangala",
        "campus_lat": 12.9352,
        "campus_lng": 77.6245,
        "squad_size": 3,
        "budget_tier_inr": 199,
        "vibe_tag": "Chill Aesthetic Cafe",
        "slot_time": "2026-12-21T16:00:00+05:30",  # a Monday
        "excluded_venue_ids": [],
        "hold_expires_at": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat(),
    }
    room.update(overrides)
    return room


def _member(user_id: str, paid: bool) -> dict[str, Any]:
    return {
        "id": f"m-{user_id}",
        "room_id": "room-1",
        "user_id": user_id,
        "dietary_pref": "VEG",
        "payment_status": "PAID" if paid else "PENDING",
        "paid_amount_inr": 199 if paid else 0,
    }


@pytest.mark.asyncio
async def test_match_survives_slots_falling_back_to_replay_after_live_search() -> None:
    live_search = {
        "restaurants": [
            {"id": "not-in-snapshot", "name": "Live Only Cafe", "rating": "4.8", "distance": "1 km"}
        ]
    }

    def call_tool(name: str, arguments: dict[str, Any]) -> Any:
        if name == "search_restaurants_dineout":
            return SimpleNamespace(structured_content=live_search, content=[], is_error=False)
        raise RuntimeError("429 Too Many Requests")

    connector = SwiggyMcpConnector(_make_settings())
    with (
        patch("mcp_client.swiggy_connector.open_mcp_session", lambda **_: _fake_session_ctx(call_tool)),
        patch.object(settings, "GEMINI_API_KEY", ""),
    ):
        result = await run_yield_match(connector, _room(), [_member("host", False)])

    assert result.matched_venue_id != "not-in-snapshot"


def test_yield_days_are_monday_to_thursday_with_optional_friday() -> None:
    monday = datetime.fromisoformat("2026-12-21T16:00:00+05:30")
    friday = monday + timedelta(days=4)
    saturday = monday + timedelta(days=5)

    assert is_yield_day(monday)
    assert not is_yield_day(friday)
    assert is_yield_day(friday, include_friday=True)
    assert not is_yield_day(saturday, include_friday=True)


@pytest.mark.asyncio
async def test_match_rejects_weekend_slot_when_demo_controls_off() -> None:
    bundle = (
        _room(slot_time="2026-12-19T16:00:00+05:30"),
        [_member("host", False), _member("b", False)],
        None,
    )
    with (
        patch.object(squads, "_load_room_bundle_sync", return_value=bundle),
        patch.object(settings, "ENABLE_DEMO_CONTROLS", False),
    ):
        with pytest.raises(HTTPException) as err:
            await squads.match_squad_table("MYST-TEST", MagicMock(), student=HOST)

    assert err.value.detail["error"]["code"] == "OUTSIDE_YIELD_DAYS"


@pytest.mark.asyncio
async def test_wider_radius_finds_a_venue_beyond_five_km() -> None:
    far = {"restaurants": [{"id": "far", "name": "Far Cafe", "rating": "4.6", "distance": "6 km"}]}

    def call_tool(name: str, arguments: dict[str, Any]) -> Any:
        payload = far if name == "search_restaurants_dineout" else {"slots": [{"slot_time": "16:00"}]}
        return SimpleNamespace(structured_content=payload, content=[], is_error=False)

    connector = SwiggyMcpConnector(_make_settings(ENABLE_MCP_REPLAY_FALLBACK=False))
    with (
        patch("mcp_client.swiggy_connector.open_mcp_session", lambda **_: _fake_session_ctx(call_tool)),
        patch.object(settings, "GEMINI_API_KEY", ""),
    ):
        result = await run_yield_match(connector, _room(), [_member("host", False)], radius_km=6.5)

    assert result.matched_venue_id == "far"


@pytest.mark.asyncio
async def test_resize_locks_the_table_for_the_members_who_paid() -> None:
    members = [_member("host", True), _member("b", True), _member("c", False)]
    bundle = (_room(status="PAYMENT_HOLD"), members, {"room_id": "room-1"})
    commit = MagicMock()
    with (
        patch.object(squads, "_load_room_bundle_sync", return_value=bundle),
        patch.object(squads, "_commit_resize_sync", commit),
        patch.object(squads, "broadcast_room_event", AsyncMock()),
    ):
        response = await squads.resize_to_paid("MYST-TEST", student=HOST)

    assert response.status == "MYSTERY_LOCKED"
    assert (response.paid_count, response.total_members) == (2, 2)
    room_id, unpaid_ids, squad_size, _signature = commit.call_args.args
    assert (room_id, unpaid_ids, squad_size) == ("room-1", ["m-c"], 2)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("caller", "paid", "code"),
    [("b", True, "ONLY_HOST_CAN_RESIZE"), ("host", False, "NOT_ENOUGH_PAID_MEMBERS")],
)
async def test_resize_is_refused(caller: str, paid: bool, code: str) -> None:
    members = [_member("host", True), _member("b", paid), _member("c", False)]
    bundle = (_room(status="PAYMENT_HOLD"), members, {})
    with patch.object(squads, "_load_room_bundle_sync", return_value=bundle):
        with pytest.raises(HTTPException) as err:
            await squads.resize_to_paid("MYST-TEST", student=HOST.model_copy(update={"id": caller}))

    assert err.value.detail["error"]["code"] == code


@pytest.mark.asyncio
async def test_host_can_release_the_hold_and_refund() -> None:
    bundle = (_room(status="PAYMENT_HOLD"), [_member("host", True), _member("b", False)], {})
    expire = MagicMock()
    with (
        patch.object(squads, "_load_room_bundle_sync", return_value=bundle),
        patch.object(squads, "_expire_hold_sync", expire),
        patch.object(squads, "broadcast_room_event", AsyncMock()),
    ):
        await squads.release_hold("MYST-TEST", student=HOST)

    expire.assert_called_once_with("room-1")


async def _events(rows: list[dict[str, Any]], **kwargs: Any) -> list[str]:
    connector = MagicMock()
    connector.call_tool = AsyncMock(return_value=({"events": rows}, None))
    found = await discover_nearby_events(
        connector, lat=12.93, lng=77.62, enrich_top_event=False, **kwargs
    )
    return [event.event_id for event in found]


@pytest.mark.asyncio
async def test_scenes_prefers_an_event_in_the_cafe_locality() -> None:
    rows = [
        {"eventId": "cheap-far", "eventName": "Gig", "area": "Whitefield", "price": 100},
        {"eventId": "local", "eventName": "Gig", "area": "Koramangala", "price": 900},
    ]

    assert (await _events(rows, locality="Koramangala 4th Block"))[0] == "local"


@pytest.mark.asyncio
async def test_scenes_falls_back_to_the_closest_event_outside_the_radius() -> None:
    rows = [
        {"eventId": "farther", "eventName": "Gig", "lat": 13.10, "lng": 77.62},
        {"eventId": "nearer", "eventName": "Gig", "lat": 13.00, "lng": 77.62},
    ]

    assert (await _events(rows))[0] == "nearer"
