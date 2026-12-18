"""Judge trace inspector: ordering, redaction summary, and access guards."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from core.security import require_verified_student
from main import app
from tests.test_pass_guardrails import _FakeSupabaseAdmin, _student


@pytest.fixture
def traced_room() -> Iterator[tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, Any]]]:
    store: dict[str, list[dict[str, Any]]] = {
        "squad_rooms": [{"id": "room-1", "room_code": "MYST-7777", "host_id": "stu-a"}],
        "squad_members": [{"id": "mem-1", "room_id": "room-1", "user_id": "stu-a"}],
        "mystery_matches": [
            {
                "room_id": "room-1",
                "mystery_token": "mtok_abc",
                "public_clues": {"clues": ["2 km away"]},
                "blurred_zone": {"radius_meters": 950},
                "is_revealed": False,
            }
        ],
        "mcp_trace_logs": [
            {"id": "t1", "room_id": "room-1", "mcp_server": "swiggy-dineout",
             "tool_name": "search_restaurants_dineout", "latency_ms": 120,
             "is_cached_replay": False, "request_payload": {}, "response_payload": {}},
            {"id": "t2", "room_id": "room-1", "mcp_server": "swiggy-dineout",
             "tool_name": "get_available_slots", "latency_ms": 80,
             "is_cached_replay": True, "request_payload": {}, "response_payload": {}},
        ],
    }
    active = {"student": _student("stu-a", "a@campus.ac.in", "Aarav")}
    fake = _FakeSupabaseAdmin(store)
    app.dependency_overrides[require_verified_student] = lambda: active["student"]
    with (
        patch("routers.squads.get_supabase_admin", return_value=fake),
        patch("services.trace_logger.get_supabase_admin", return_value=fake),
        patch("services.trace_logger.settings") as trace_settings,
        patch("routers.traces.settings") as router_settings,
    ):
        trace_settings.is_supabase_configured = True
        router_settings.ENABLE_DEMO_CONTROLS = True
        with TestClient(app) as client:
            yield client, store, {"active": active, "settings": router_settings}
    app.dependency_overrides.clear()


def test_trace_returns_ordered_steps_and_redaction_summary(traced_room: Any) -> None:
    client, _store, _ctx = traced_room
    body = client.get("/api/mcp-trace/myst-7777").json()

    assert [s["tool_name"] for s in body["steps"]] == ["search_restaurants_dineout", "get_available_slots"]
    assert (body["total_calls"], body["total_latency_ms"]) == (2, 200)
    assert (body["live_calls_count"], body["replay_calls_count"]) == (1, 1)
    assert body["redaction_diff"]["exposed_student_clues"] == ["2 km away"]
    assert body["redaction_diff"]["blurred_radius_meters"] == 950
    assert "name" in body["redaction_diff"]["sealed_fields"]


def test_trace_is_blocked_when_demo_controls_are_off(traced_room: Any) -> None:
    client, _store, ctx = traced_room
    ctx["settings"].ENABLE_DEMO_CONTROLS = False
    resp = client.get("/api/mcp-trace/MYST-7777")

    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "TRACE_INSPECTOR_DISABLED"


def test_trace_is_blocked_for_non_members(traced_room: Any) -> None:
    client, _store, ctx = traced_room
    ctx["active"]["student"] = _student("stu-z", "z@campus.ac.in", "Zed")

    assert client.get("/api/mcp-trace/MYST-7777").status_code == 403
