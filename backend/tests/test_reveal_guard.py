"""Pytest tests for Phase 6 server-enforced T-45 reveal guard and Swiggy Scenes pairing."""

from __future__ import annotations

import asyncio
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from core.config import Settings
from core.security import require_verified_student
from main import app
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import ScenesEvent, StudentProfileOut
from services.clue_masker import encrypt_venue_payload
from services.reveal_guard import get_or_trigger_reveal


def _student(user_id: str, email: str, name: str) -> StudentProfileOut:
    return StudentProfileOut(
        id=user_id,
        email=email,
        display_name=name,
        college_domain="campus.ac.in",
        campus_id="blr-koramangala",
        is_verified=True,
        monthly_rerolls_remaining=1,
        dinecash_balance_inr=0,
    )


class _FakeRevealTableQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table_name: str) -> None:
        self._store = store
        self._table_name = table_name
        self._filters: dict[str, Any] = {}
        self._update_patch: dict[str, Any] | None = None
        self._limit: int | None = None

    def select(self, *_args: Any, **_kwargs: Any) -> _FakeRevealTableQuery:
        return self

    def eq(self, col: str, val: Any) -> _FakeRevealTableQuery:
        self._filters[col] = val
        return self

    def order(self, *_args: Any, **_kwargs: Any) -> _FakeRevealTableQuery:
        return self

    def limit(self, count: int) -> _FakeRevealTableQuery:
        self._limit = count
        return self

    def update(self, patch_values: dict[str, Any]) -> _FakeRevealTableQuery:
        self._update_patch = dict(patch_values)
        return self

    def execute(self) -> SimpleNamespace:
        rows = self._store.setdefault(self._table_name, [])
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


class _FakeSupabaseAdmin:
    def __init__(self, store: dict[str, list[dict[str, Any]]]) -> None:
        self.store = store

    def table(self, name: str) -> _FakeRevealTableQuery:
        return _FakeRevealTableQuery(self.store, name)


@pytest.fixture
def reveal_env() -> Iterator[tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector]]:
    test_settings = Settings(
        APP_ENV="development",
        GEMINI_API_KEY="",
        ENABLE_DEMO_CONTROLS=True,
        ENABLE_DEMO_STUDENT_BYPASS=True,
        ENABLE_MCP_REPLAY_FALLBACK=True,
        MYSTERY_VAULT_KEY="phase6-test-vault-secret-32-bytes",
        QR_SIGNING_SECRET="phase6-test-qr-secret",
    )

    encrypted_blob = encrypt_venue_payload(
        {
            "venue_id": "venue-3wave",
            "name": "Third Wave Coffee & Kitchen",
            "rating": 4.5,
            "address": "80 Feet Rd, Koramangala 4th Block",
            "locality": "Koramangala",
            "lat": 12.9358,
            "lng": 77.6241,
            "distance_km": 1.4,
            "veg_combo_items": ["Peri-Peri Paneer Skewers", "Classic Cold Brew"],
            "non_veg_combo_items": ["Smoky Chicken Sliders", "Iced Vietnamese Latte"],
            "estimated_retail_value_inr": 440,
        },
        vault_key=test_settings.MYSTERY_VAULT_KEY,
    )

    future_reveal = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
    future_slot = (datetime.now(timezone.utc) + timedelta(hours=2, minutes=45)).isoformat()

    store: dict[str, list[dict[str, Any]]] = {
        "squad_rooms": [
            {
                "id": "room-6",
                "room_code": "MYST-6666",
                "host_id": "stu-a",
                "campus_id": "blr-koramangala",
                "campus_lat": 12.9352,
                "campus_lng": 77.6245,
                "squad_size": 2,
                "budget_tier_inr": 199,
                "vibe_tag": "Chill Aesthetic Cafe",
                "slot_time": future_slot,
                "status": "MYSTERY_LOCKED",
            }
        ],
        "squad_members": [
            {
                "id": "m-1",
                "room_id": "room-6",
                "user_id": "stu-a",
                "dietary_pref": "VEG",
                "payment_status": "PAID",
                "paid_amount_inr": 199,
                "student_profiles": {"display_name": "Aarav"},
            },
            {
                "id": "m-2",
                "room_id": "room-6",
                "user_id": "stu-b",
                "dietary_pref": "NON_VEG",
                "payment_status": "PAID",
                "paid_amount_inr": 199,
                "student_profiles": {"display_name": "Meera"},
            },
        ],
        "mystery_matches": [
            {
                "id": "match-6",
                "room_id": "room-6",
                "mystery_token": "mtok_phase6",
                "matched_venue_id": "venue-3wave",
                "encrypted_venue_payload": encrypted_blob,
                "public_clues": {"clues": ["1.4 km away"], "estimated_retail_value_inr": 440},
                "blurred_zone": {"anchor_lat": 12.936, "anchor_lng": 77.625, "radius_meters": 950},
                "qr_signature": "sig123456789",
                "reveal_at": future_reveal,
                "scenes_event_payload": None,
                "is_revealed": False,
            }
        ],
    }

    fake_admin = _FakeSupabaseAdmin(store)
    connector = SwiggyMcpConnector(settings=test_settings)
    app.state.swiggy_mcp = connector
    app.dependency_overrides[require_verified_student] = lambda: _student(
        "stu-a", "a@campus.ac.in", "Aarav"
    )

    with (
        patch("routers.squads.get_supabase_admin", return_value=fake_admin),
        patch("services.reveal_guard.get_supabase_admin", return_value=fake_admin),
        patch("services.reveal_guard.settings", test_settings),
        patch("services.clue_masker.settings", test_settings),
    ):
        with TestClient(app) as client:
            yield client, store, connector

    app.dependency_overrides.clear()


def test_status_blocks_early_reveal(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    client, _store, _connector = reveal_env
    resp = client.get("/api/reveals/MYST-6666/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_revealed"] is False
    assert body["revealed_pass"] is None
    assert body["seconds_remaining"] > 7000


def test_status_auto_reveals_when_t45_reached(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    client, store, _connector = reveal_env
    store["mystery_matches"][0]["reveal_at"] = (
        datetime.now(timezone.utc) - timedelta(seconds=5)
    ).isoformat()

    sample_event = ScenesEvent(
        event_id="ev-1",
        title="Indie Acoustic Sunset Open-Mic",
        category="Open Mic",
        venue_name="Atta Galatta Rooftop",
        address="Koramangala 5th Block",
        lat=12.934,
        lng=77.621,
        distance_from_cafe_km=0.5,
        start_time_display="18:30",
        price_inr=149,
    )

    with patch(
        "services.reveal_guard.scenes_tools.discover_nearby_events",
        new=AsyncMock(return_value=[sample_event]),
    ) as mock_scenes:
        resp = client.get("/api/reveals/MYST-6666/status")

    assert resp.status_code == 200
    body = resp.json()
    assert body["is_revealed"] is True
    assert body["status"] == "UNVEILED_T45"
    assert body["revealed_pass"]["venue"]["name"] == "Third Wave Coffee & Kitchen"
    assert body["revealed_pass"]["paired_scenes_event"]["title"] == "Indie Acoustic Sunset Open-Mic"
    assert mock_scenes.await_count == 1


@pytest.mark.asyncio
async def test_concurrent_reveal_is_idempotent(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    _client, store, connector = reveal_env
    store["mystery_matches"][0]["reveal_at"] = (
        datetime.now(timezone.utc) - timedelta(seconds=5)
    ).isoformat()

    sample_event = ScenesEvent(
        event_id="ev-2",
        title="Campus Comedy Night",
        category="Comedy Gig",
        venue_name="Koramangala Social",
        address="Koramangala",
        lat=12.935,
        lng=77.623,
        distance_from_cafe_km=0.3,
        start_time_display="19:00",
        price_inr=199,
    )

    with patch(
        "services.reveal_guard.scenes_tools.discover_nearby_events",
        new=AsyncMock(return_value=[sample_event]),
    ) as mock_scenes:
        res1, res2 = await asyncio.gather(
            get_or_trigger_reveal("MYST-6666", connector, "stu-a", force_time_warp=False),
            get_or_trigger_reveal("MYST-6666", connector, "stu-b", force_time_warp=False),
        )

    assert res1.is_revealed is True
    assert res2.is_revealed is True
    assert res1.revealed_pass is not None
    assert res2.revealed_pass is not None
    assert res1.revealed_pass.venue.name == res2.revealed_pass.venue.name
    assert mock_scenes.await_count == 1


def test_demo_fast_forward_requires_locked_payment(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    client, store, _connector = reveal_env
    store["squad_rooms"][0]["status"] = "PAYMENT_HOLD"
    resp = client.post("/api/reveals/MYST-6666/demo-fast-forward")
    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "SQUAD_PAYMENT_INCOMPLETE"


def test_demo_fast_forward_triggers_scenes_mcp_and_broadcast(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    client, store, _connector = reveal_env

    sample_event = ScenesEvent(
        event_id="ev-3",
        title="Vinyl Listening Session",
        category="Live Music",
        venue_name="Record Room",
        address="Indiranagar",
        lat=12.971,
        lng=77.641,
        distance_from_cafe_km=2.1,
        start_time_display="20:00",
        price_inr=249,
    )

    with (
        patch(
            "services.reveal_guard.scenes_tools.discover_nearby_events",
            new=AsyncMock(return_value=[sample_event]),
        ) as mock_scenes,
        patch("services.reveal_guard.broadcast_room_event", new=AsyncMock()) as mock_broadcast,
    ):
        resp = client.post("/api/reveals/MYST-6666/demo-fast-forward")

    assert resp.status_code == 200
    body = resp.json()
    assert body["is_revealed"] is True
    assert body["status"] == "UNVEILED_T45"
    assert store["squad_rooms"][0]["status"] == "UNVEILED_T45"
    assert store["mystery_matches"][0]["scenes_event_payload"]["event_id"] == "ev-3"
    assert mock_scenes.await_count == 1
    assert mock_broadcast.await_count == 2


def test_check_in_rejects_before_reveal(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    client, _store, _connector = reveal_env
    resp = client.post("/api/reveals/MYST-6666/check-in", json={"qr_payload": "MYST|MYST-6666|2PAX|1V1NV|199|deadbeef1234"})
    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "PASS_NOT_UNVEILED"


def test_check_in_verifies_hmac_and_rejects_tamper(
    reveal_env: tuple[TestClient, dict[str, list[dict[str, Any]]], SwiggyMcpConnector],
) -> None:
    client, store, _connector = reveal_env
    store["squad_rooms"][0]["status"] = "UNVEILED_T45"
    store["mystery_matches"][0]["is_revealed"] = True

    with patch("services.reveal_guard.broadcast_room_event", new=AsyncMock()) as mock_broadcast:
        status_resp = client.get("/api/reveals/MYST-6666/status")
        assert status_resp.status_code == 200
        valid_qr = status_resp.json()["revealed_pass"]["qr_payload"]

        tampered = valid_qr[:-1] + ("0" if valid_qr[-1] != "0" else "1")
        bad_resp = client.post("/api/reveals/MYST-6666/check-in", json={"qr_payload": tampered})
        assert bad_resp.status_code == 400
        assert bad_resp.json()["error"]["code"] == "INVALID_QR_SIGNATURE"

        wrong_room = valid_qr.replace("MYST-6666", "MYST-9999")
        mismatch_resp = client.post("/api/reveals/MYST-6666/check-in", json={"qr_payload": wrong_room})
        assert mismatch_resp.status_code == 400
        assert mismatch_resp.json()["error"]["code"] == "INVALID_QR_SIGNATURE"

        ok_resp = client.post("/api/reveals/MYST-6666/check-in", json={"qr_payload": valid_qr})
        assert ok_resp.status_code == 200
        body = ok_resp.json()
        assert body["valid"] is True
        assert body["status"] == "CHECKED_IN"
        assert body["pax_count"] == 2
        assert body["veg_count"] == 1
        assert body["non_veg_count"] == 1
        assert store["squad_rooms"][0]["status"] == "CHECKED_IN"
        assert mock_broadcast.await_count == 1

        repeat_resp = client.post("/api/reveals/MYST-6666/check-in", json={"qr_payload": valid_qr})
        assert repeat_resp.status_code == 200
        assert "already checked in" in repeat_resp.json()["message"].lower()
        assert mock_broadcast.await_count == 1
