"""FastAPI TestClient tests for Phase 4 squad state and /match endpoints."""

from __future__ import annotations

from collections.abc import Iterator
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from core.config import Settings
from core.security import require_verified_student
from main import app
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import StudentProfileOut
from services.clue_masker import encrypt_venue_payload


def _student(user_id: str, email: str, name: str) -> StudentProfileOut:
    return StudentProfileOut(
        id=user_id,
        email=email,
        display_name=name,
        college_domain="campus.ac.in",
        campus_id="blr-koramangala",
        is_verified=True,
        monthly_rerolls_remaining=2,
        dinecash_balance_inr=0,
    )


class _FakeSquadTableQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table_name: str) -> None:
        self._store = store
        self._table_name = table_name
        self._filters: dict[str, Any] = {}
        self._upsert_row: dict[str, Any] | None = None
        self._update_patch: dict[str, Any] | None = None
        self._limit: int | None = None

    def select(self, *_args: Any, **_kwargs: Any) -> _FakeSquadTableQuery:
        return self

    def eq(self, col: str, val: Any) -> _FakeSquadTableQuery:
        self._filters[col] = val
        return self

    def order(self, *_args: Any, **_kwargs: Any) -> _FakeSquadTableQuery:
        return self

    def limit(self, count: int) -> _FakeSquadTableQuery:
        self._limit = count
        return self

    def upsert(self, row: dict[str, Any], on_conflict: str | None = None) -> _FakeSquadTableQuery:
        del on_conflict
        self._upsert_row = dict(row)
        rows = self._store.setdefault(self._table_name, [])
        rows[:] = [r for r in rows if r.get("room_id") != row.get("room_id")]
        rows.append(self._upsert_row)
        return self

    def update(self, patch_values: dict[str, Any]) -> _FakeSquadTableQuery:
        self._update_patch = dict(patch_values)
        return self

    def execute(self) -> SimpleNamespace:
        rows = self._store.setdefault(self._table_name, [])
        if self._upsert_row is not None:
            return SimpleNamespace(data=[self._upsert_row])

        matched = [
            row
            for row in rows
            if all(row.get(col) == val for col, val in self._filters.items())
        ]
        if self._update_patch is not None:
            for row in matched:
                row.update(self._update_patch)
            return SimpleNamespace(data=matched)

        if self._limit is not None:
            matched = matched[: self._limit]
        return SimpleNamespace(data=matched)


class _FakeSquadSupabaseAdmin:
    def __init__(self, store: dict[str, list[dict[str, Any]]]) -> None:
        self.store = store

    def table(self, name: str) -> _FakeSquadTableQuery:
        return _FakeSquadTableQuery(self.store, name)


@pytest.fixture()
def client() -> Iterator[TestClient]:
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()


def _base_store(status: str = "LOBBY_OPEN", excluded: list[str] | None = None) -> dict[str, list[dict[str, Any]]]:
    room_id = "00000000-0000-0000-0000-000000000101"
    return {
        "squad_rooms": [
            {
                "id": room_id,
                "room_code": "MYST-TEST",
                "host_id": "student-a",
                "campus_id": "blr-koramangala",
                "campus_lat": 12.9352,
                "campus_lng": 77.6245,
                "squad_size": 4,
                "budget_tier_inr": 199,
                "vibe_tag": "Chill Aesthetic Cafe",
                "slot_time": "2026-12-18T16:00:00+05:30",
                "hold_expires_at": None,
                "status": status,
                "excluded_venue_ids": excluded or [],
            }
        ],
        "squad_members": [
            {
                "id": "mem-1",
                "room_id": room_id,
                "user_id": "student-a",
                "dietary_pref": "VEG",
                "vibe_vote": "Chill Aesthetic Cafe",
                "payment_status": "PENDING",
                "paid_amount_inr": 0,
                "paid_at": None,
                "created_at": "2026-12-18T09:00:00+00:00",
                "student_profiles": {"display_name": "Aarav (Host)"},
            },
            {
                "id": "mem-2",
                "room_id": room_id,
                "user_id": "student-b",
                "dietary_pref": "NON_VEG",
                "vibe_vote": "Chill Aesthetic Cafe",
                "payment_status": "PENDING",
                "paid_amount_inr": 0,
                "paid_at": None,
                "created_at": "2026-12-18T09:01:00+00:00",
                "student_profiles": {"display_name": "Diya (Mate)"},
            },
        ],
        "mystery_matches": [],
    }


def test_match_endpoint_guards_room_not_found_and_non_host(client: TestClient) -> None:
    admin = _FakeSquadSupabaseAdmin(_base_store())
    friend = _student("student-b", "student.b@campus.ac.in", "Diya")
    app.dependency_overrides[require_verified_student] = lambda: friend

    with patch("routers.squads.get_supabase_admin", return_value=admin):
        missing = client.post("/api/squads/MYST-NOPE/match")
        assert missing.status_code == 404
        assert missing.json()["error"]["code"] == "ROOM_NOT_FOUND"

        forbidden = client.post("/api/squads/MYST-TEST/match")
        assert forbidden.status_code == 403
        assert forbidden.json()["error"]["code"] == "ONLY_HOST_CAN_MATCH"


def test_match_endpoint_guards_invalid_state_and_min_members(client: TestClient) -> None:
    host = _student("student-a", "student.a@campus.ac.in", "Aarav")
    app.dependency_overrides[require_verified_student] = lambda: host

    matched_admin = _FakeSquadSupabaseAdmin(_base_store(status="YIELD_MATCHED"))
    with patch("routers.squads.get_supabase_admin", return_value=matched_admin):
        conflict = client.post("/api/squads/MYST-TEST/match")
        assert conflict.status_code == 409
        assert conflict.json()["error"]["code"] == "INVALID_ROOM_STATE"

    solo_store = _base_store()
    solo_store["squad_members"] = solo_store["squad_members"][:1]
    solo_admin = _FakeSquadSupabaseAdmin(solo_store)
    with patch("routers.squads.get_supabase_admin", return_value=solo_admin):
        too_small = client.post("/api/squads/MYST-TEST/match")
        assert too_small.status_code == 422
        assert too_small.json()["error"]["code"] == "MIN_SQUAD_SIZE_REQUIRED"


def test_match_endpoint_returns_422_with_suggestions_when_all_venues_excluded(
    client: TestClient,
) -> None:
    host = _student("student-a", "student.a@campus.ac.in", "Aarav")
    app.dependency_overrides[require_verified_student] = lambda: host

    test_settings = Settings(
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-key",
        GEMINI_API_KEY="",
        ENABLE_MCP_REPLAY_FALLBACK=True,
        MYSTERY_VAULT_KEY="unit-test-mystery-vault-secret-key-32",
    )
    app.state.swiggy_mcp = SwiggyMcpConnector(settings=test_settings, trace_callback=AsyncMock())

    excluded_admin = _FakeSquadSupabaseAdmin(
        _base_store(excluded=["1450311", "1219250", "1054817", "1000559"])
    )
    with (
        patch("routers.squads.get_supabase_admin", return_value=excluded_admin),
        patch("services.yield_matcher.settings", test_settings),
    ):
        resp = client.post("/api/squads/MYST-TEST/match")
        assert resp.status_code == 422
        body = resp.json()
        assert body["error"]["code"] == "NO_ELIGIBLE_VENUES"
        assert len(body["error"]["suggestions"]) >= 1


def test_match_endpoint_seals_venue_and_broadcasts_zero_spoiler_state(
    client: TestClient,
) -> None:
    host = _student("student-a", "student.a@campus.ac.in", "Aarav")
    app.dependency_overrides[require_verified_student] = lambda: host

    test_settings = Settings(
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-key",
        GEMINI_API_KEY="",
        ENABLE_MCP_REPLAY_FALLBACK=True,
        MYSTERY_VAULT_KEY="unit-test-mystery-vault-secret-key-32",
    )
    app.state.swiggy_mcp = SwiggyMcpConnector(settings=test_settings, trace_callback=AsyncMock())

    store = _base_store()
    admin = _FakeSquadSupabaseAdmin(store)
    broadcast_mock = AsyncMock()

    with (
        patch("routers.squads.get_supabase_admin", return_value=admin),
        patch("routers.squads.broadcast_room_event", broadcast_mock),
        patch("services.yield_matcher.settings", test_settings),
        patch("services.clue_masker.settings", test_settings),
    ):
        resp = client.post("/api/squads/MYST-TEST/match")

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "YIELD_MATCHED"
    assert body["veg_count"] == 1
    assert body["non_veg_count"] == 1
    assert body["revealed_pass"] is None
    assert body["mystery_match"]["mystery_token"].startswith("mtok_")
    assert body["mystery_match"]["is_revealed"] is False
    assert body["mystery_match"]["blurred_zone"]["radius_meters"] == 950
    assert len(body["mystery_match"]["clues"]) >= 3

    # Ensure zero venue names or exact coordinates leak into API response
    serialized = resp.text.lower()
    for forbidden in ("baci baci", "kenko life", "fast coffee", "fresh pressery", "12.9339314"):
        assert forbidden not in serialized

    assert store["squad_rooms"][0]["status"] == "YIELD_MATCHED"
    assert len(store["mystery_matches"]) == 1
    broadcast_mock.assert_awaited_once()
    assert broadcast_mock.await_args.kwargs["event"] == "MATCH_READY"


def test_get_squad_state_enforces_membership_and_reveal_gate(client: TestClient) -> None:
    store = _base_store(status="YIELD_MATCHED")
    room_id = store["squad_rooms"][0]["id"]
    vault_key = "unit-test-mystery-vault-secret-key-32"
    test_settings = Settings(
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-key",
        MYSTERY_VAULT_KEY=vault_key,
    )
    encrypted = encrypt_venue_payload(
        {
            "venue_id": "1450311",
            "name": "Baci Baci Osteria",
            "rating": 4.4,
            "address": "Koramangala 4th Block",
            "locality": "Koramangala",
            "lat": 12.933931,
            "lng": 77.626231,
            "distance_km": 1.2,
            "veg_combo_items": ["1x Truffle Mushroom Crostini + Iced Coffee"],
            "non_veg_combo_items": ["1x Smoked Chicken Panini + Iced Coffee"],
            "estimated_retail_value_inr": 440,
        },
        vault_key=vault_key,
    )
    store["mystery_matches"].append(
        {
            "room_id": room_id,
            "mystery_token": "mtok_deadbeefcafe",
            "matched_venue_id": "1450311",
            "encrypted_venue_payload": encrypted,
            "public_clues": {
                "clues": ["1.2 km from campus", "4.4★ student favorite", "Italian Cafe"],
                "cuisine_tags": ["Italian", "Coffee"],
                "estimated_retail_value_inr": 440,
            },
            "blurred_zone": {"anchor_lat": 12.936, "anchor_lng": 77.628, "radius_meters": 950},
            "reveal_at": "2026-12-18T09:45:00+00:00",
            "is_revealed": False,
        }
    )
    admin = _FakeSquadSupabaseAdmin(store)

    outsider = _student("student-outsider", "outsider@campus.ac.in", "Outsider")
    app.dependency_overrides[require_verified_student] = lambda: outsider
    with patch("routers.squads.get_supabase_admin", return_value=admin):
        forbidden = client.get("/api/squads/MYST-TEST")
        assert forbidden.status_code == 403
        assert forbidden.json()["error"]["code"] == "NOT_A_SQUAD_MEMBER"

    friend = _student("student-b", "student.b@campus.ac.in", "Diya")
    app.dependency_overrides[require_verified_student] = lambda: friend
    with (
        patch("routers.squads.get_supabase_admin", return_value=admin),
        patch("services.clue_masker.settings", test_settings),
    ):
        masked = client.get("/api/squads/MYST-TEST")
        assert masked.status_code == 200
        masked_body = masked.json()
        assert masked_body["revealed_pass"] is None
        assert "Baci Baci" not in masked.text

        # Flip reveal flag to simulate Phase 6 T-45 unlock
        store["mystery_matches"][0]["is_revealed"] = True
        unveiled = client.get("/api/squads/MYST-TEST")
        assert unveiled.status_code == 200
        unveiled_body = unveiled.json()
        assert unveiled_body["revealed_pass"]["venue"]["name"] == "Baci Baci Osteria"
        assert unveiled_body["revealed_pass"]["mystery_token"] == "mtok_deadbeefcafe"
