"""Pytest tests for Phase 5 per-head pass locking, 15-min hold expiry, Re-Roll, and DineCash guardrails."""

from __future__ import annotations

import copy
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from core.config import Settings
from core.security import require_verified_student
from main import app
from mcp_client.swiggy_connector import SwiggyMcpConnector
from models.schemas import StudentProfileOut
from services.clue_masker import build_signed_qr_payload, verify_qr_payload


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


class _FakeTableQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table_name: str) -> None:
        self._store = store
        self._table_name = table_name
        self._filters: dict[str, Any] = {}
        self._in_filters: dict[str, list[Any]] = {}
        self._upsert_row: dict[str, Any] | None = None
        self._update_patch: dict[str, Any] | None = None
        self._delete_mode = False
        self._limit: int | None = None

    def select(self, *_args: Any, **_kwargs: Any) -> _FakeTableQuery:
        return self

    def eq(self, col: str, val: Any) -> _FakeTableQuery:
        self._filters[col] = val
        return self

    def in_(self, col: str, values: list[Any]) -> _FakeTableQuery:
        self._in_filters[col] = list(values)
        return self

    def order(self, *_args: Any, **_kwargs: Any) -> _FakeTableQuery:
        return self

    def limit(self, count: int) -> _FakeTableQuery:
        self._limit = count
        return self

    def upsert(self, row: dict[str, Any], on_conflict: str | None = None) -> _FakeTableQuery:
        del on_conflict
        self._upsert_row = dict(row)
        rows = self._store.setdefault(self._table_name, [])
        rows[:] = [r for r in rows if r.get("room_id") != row.get("room_id")]
        rows.append(self._upsert_row)
        return self

    def update(self, patch_values: dict[str, Any]) -> _FakeTableQuery:
        self._update_patch = dict(patch_values)
        return self

    def delete(self) -> _FakeTableQuery:
        self._delete_mode = True
        return self

    def execute(self) -> SimpleNamespace:
        rows = self._store.setdefault(self._table_name, [])
        if self._upsert_row is not None:
            return SimpleNamespace(data=[self._upsert_row])

        matched = [
            row
            for row in rows
            if all(row.get(col) == val for col, val in self._filters.items())
            and all(row.get(col) in values for col, values in self._in_filters.items())
        ]
        if self._delete_mode:
            rows[:] = [
                row
                for row in rows
                if not all(row.get(col) == val for col, val in self._filters.items())
            ]
            return SimpleNamespace(data=matched)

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

    def table(self, name: str) -> _FakeTableQuery:
        return _FakeTableQuery(self.store, name)


@pytest.fixture
def client_and_store() -> Iterator[tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]]]:
    current_month = datetime.now(timezone.utc).strftime("%Y-%m")
    future_reveal = (datetime.now(timezone.utc) + timedelta(hours=3)).isoformat()
    future_slot = (datetime.now(timezone.utc) + timedelta(hours=3, minutes=45)).isoformat()

    store: dict[str, list[dict[str, Any]]] = {
        "student_profiles": [
            {
                "id": "stu-a",
                "email": "a@campus.ac.in",
                "display_name": "Aarav",
                "monthly_rerolls_remaining": 1,
                "reroll_month_key": current_month,
                "dinecash_balance_inr": 0,
            },
            {
                "id": "stu-b",
                "email": "b@campus.ac.in",
                "display_name": "Meera",
                "monthly_rerolls_remaining": 1,
                "reroll_month_key": current_month,
                "dinecash_balance_inr": 0,
            },
        ],
        "squad_rooms": [
            {
                "id": "room-1",
                "room_code": "MYST-5555",
                "host_id": "stu-a",
                "campus_id": "blr-koramangala",
                "campus_lat": 12.9352,
                "campus_lng": 77.6245,
                "squad_size": 2,
                "budget_tier_inr": 199,
                "vibe_tag": "Chill Aesthetic Cafe",
                "slot_time": future_slot,
                "hold_expires_at": None,
                "excluded_venue_ids": [],
                "status": "YIELD_MATCHED",
            }
        ],
        "squad_members": [
            {
                "id": "mem-1",
                "room_id": "room-1",
                "user_id": "stu-a",
                "dietary_pref": "NON_VEG",
                "vibe_vote": "Chill Aesthetic Cafe",
                "payment_status": "PENDING",
                "paid_amount_inr": 0,
                "paid_at": None,
                "student_profiles": {"display_name": "Aarav"},
            },
            {
                "id": "mem-2",
                "room_id": "room-1",
                "user_id": "stu-b",
                "dietary_pref": "VEG",
                "vibe_vote": "Chill Aesthetic Cafe",
                "payment_status": "PENDING",
                "paid_amount_inr": 0,
                "paid_at": None,
                "student_profiles": {"display_name": "Meera"},
            },
        ],
        "mystery_matches": [
            {
                "id": "match-1",
                "room_id": "room-1",
                "mystery_token": "mtok_initial123",
                "matched_venue_id": "venue-initial",
                "encrypted_venue_payload": "enc_blob",
                "public_clues": {"clues": ["3.1 km away", "4.4★", "Chill"], "cuisine_tags": ["Cafe"], "estimated_retail_value_inr": 420},
                "blurred_zone": {"anchor_lat": 12.936, "anchor_lng": 77.625, "radius_meters": 950},
                "qr_signature": None,
                "reveal_at": future_reveal,
                "is_revealed": False,
            }
        ],
        "mcp_trace_logs": [],
    }

    active = {"student": _student("stu-a", "a@campus.ac.in", "Aarav")}
    fake_admin = _FakeSupabaseAdmin(store)
    test_settings = Settings(
        APP_ENV="development",
        GEMINI_API_KEY="",
        ENABLE_MCP_REPLAY_FALLBACK=True,
        MYSTERY_VAULT_KEY="phase5-test-vault-secret-32-bytes",
        QR_SIGNING_SECRET="phase5-test-qr-secret",
    )
    app.state.swiggy_mcp = SwiggyMcpConnector(settings=test_settings)
    app.dependency_overrides[require_verified_student] = lambda: active["student"]

    with (
        patch("routers.squads.get_supabase_admin", return_value=fake_admin),
        patch("services.trace_logger.get_supabase_admin", return_value=fake_admin),
        patch("services.clue_masker.settings", test_settings),
        patch("services.yield_matcher.settings", test_settings),
    ):
        with TestClient(app) as client:
            yield client, store, active

    app.dependency_overrides.clear()


def test_qr_hmac_signature_tamper_detection() -> None:
    payload, sig = build_signed_qr_payload(
        room_code="MYST-5555",
        pax_count=4,
        veg_count=2,
        non_veg_count=2,
        budget_tier_inr=199,
        signing_secret="test-secret-key",
    )
    assert payload == f"MYST|MYST-5555|4PAX|2V2NV|199|{sig}"
    assert verify_qr_payload(payload, signing_secret="test-secret-key") is True
    assert verify_qr_payload(payload.replace("4PAX", "6PAX"), signing_secret="test-secret-key") is False
    assert verify_qr_payload(payload.replace("199", "299"), signing_secret="test-secret-key") is False


def test_lock_pass_transitions_to_hold_then_mystery_locked_with_qr(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, active = client_and_store

    # First member pays -> PAYMENT_HOLD
    resp1 = client.post("/api/squads/MYST-5555/lock-pass", json={"payment_method": "SWIGGY_UPI"})
    assert resp1.status_code == 200
    body1 = resp1.json()
    assert body1["status"] == "PAYMENT_HOLD"
    assert body1["paid_count"] == 1
    assert body1["total_members"] == 2
    assert body1["hold_expires_at"] is not None

    # Idempotent retry for same member does not double-count
    resp1_retry = client.post("/api/squads/MYST-5555/lock-pass")
    assert resp1_retry.status_code == 200
    assert resp1_retry.json()["paid_count"] == 1

    # Second member pays -> MYSTERY_LOCKED + QR HMAC signature generated
    active["student"] = _student("stu-b", "b@campus.ac.in", "Meera")
    resp2 = client.post("/api/squads/MYST-5555/lock-pass", json={"payment_method": "SIMULATED_UPI"})
    assert resp2.status_code == 200
    body2 = resp2.json()
    assert body2["status"] == "MYSTERY_LOCKED"
    assert body2["paid_count"] == 2
    assert body2["hold_expires_at"] is None
    assert store["mystery_matches"][0]["qr_signature"] is not None


def _stale_bundle(store: dict[str, list[dict[str, Any]]]) -> tuple[Any, Any, Any]:
    """Copy of the room as a concurrent request would have read it before any write."""
    return copy.deepcopy(
        (store["squad_rooms"][0], store["squad_members"], store["mystery_matches"][0])
    )


def test_simultaneous_payments_still_lock_the_pass(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, active = client_and_store
    before_any_payment = _stale_bundle(store)

    with patch(
        "routers.squads._load_room_bundle_sync",
        side_effect=lambda _code: copy.deepcopy(before_any_payment),
    ):
        client.post("/api/squads/MYST-5555/lock-pass")
        active["student"] = _student("stu-b", "b@campus.ac.in", "Meera")
        resp = client.post("/api/squads/MYST-5555/lock-pass")

    assert resp.json()["status"] == "MYSTERY_LOCKED"
    assert resp.json()["paid_count"] == 2
    assert store["squad_rooms"][0]["status"] == "MYSTERY_LOCKED"
    assert store["squad_rooms"][0]["hold_expires_at"] is None
    assert store["mystery_matches"][0]["qr_signature"] is not None


def test_late_hold_write_does_not_unlock_a_locked_room(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, _active = client_and_store
    before_any_payment = _stale_bundle(store)
    # Another request locked the room after this one had already read it.
    store["squad_rooms"][0]["status"] = "MYSTERY_LOCKED"

    with patch(
        "routers.squads._load_room_bundle_sync",
        side_effect=lambda _code: copy.deepcopy(before_any_payment),
    ):
        resp = client.post("/api/squads/MYST-5555/lock-pass")

    assert resp.json()["status"] == "MYSTERY_LOCKED"
    assert resp.json()["hold_expires_at"] is None
    assert store["squad_rooms"][0]["status"] == "MYSTERY_LOCKED"


def test_hold_expiry_resets_to_lobby_open(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, active = client_and_store
    store["squad_rooms"][0]["status"] = "PAYMENT_HOLD"
    store["squad_rooms"][0]["hold_expires_at"] = (
        datetime.now(timezone.utc) - timedelta(minutes=2)
    ).isoformat()
    store["squad_members"][0]["payment_status"] = "PAID"
    store["squad_members"][0]["paid_amount_inr"] = 199

    # Calling /lock-pass after expiry returns 409 HOLD_EXPIRED and resets room
    active["student"] = _student("stu-b", "b@campus.ac.in", "Meera")
    resp = client.post("/api/squads/MYST-5555/lock-pass")
    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "HOLD_EXPIRED"
    assert store["squad_rooms"][0]["status"] == "LOBBY_OPEN"
    assert store["squad_members"][0]["payment_status"] == "REFUNDED"
    assert store["mystery_matches"] == []


def test_reroll_excludes_previous_venue_and_decrements_token(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, _active = client_and_store
    store["squad_rooms"][0]["status"] = "MYSTERY_LOCKED"

    resp1 = client.post("/api/squads/MYST-5555/reroll")
    assert resp1.status_code == 200
    body1 = resp1.json()
    assert body1["tokens_remaining"] == 0
    assert body1["mystery_match"]["mystery_token"] != "mtok_initial123"
    assert "venue-initial" in store["squad_rooms"][0]["excluded_venue_ids"]
    assert store["mystery_matches"][0]["qr_signature"] is not None

    # Second reroll in same month is blocked with 409 NO_REROLL_TOKENS
    resp2 = client.post("/api/squads/MYST-5555/reroll")
    assert resp2.status_code == 409
    assert resp2.json()["error"]["code"] == "NO_REROLL_TOKENS"


def test_reroll_and_cancel_blocked_after_t45(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, _active = client_and_store
    store["squad_rooms"][0]["status"] = "MYSTERY_LOCKED"
    store["mystery_matches"][0]["reveal_at"] = (
        datetime.now(timezone.utc) - timedelta(minutes=1)
    ).isoformat()

    reroll_resp = client.post("/api/squads/MYST-5555/reroll")
    assert reroll_resp.status_code == 409
    assert reroll_resp.json()["error"]["code"] == "POST_REVEAL_LOCKED"

    cancel_resp = client.post("/api/squads/MYST-5555/cancel")
    assert cancel_resp.status_code == 409
    assert cancel_resp.json()["error"]["code"] == "POST_REVEAL_LOCKED"


def test_cancel_credits_90_percent_dinecash(
    client_and_store: tuple[TestClient, dict[str, list[dict[str, Any]]], dict[str, StudentProfileOut]],
) -> None:
    client, store, _active = client_and_store
    store["squad_rooms"][0]["status"] = "MYSTERY_LOCKED"
    for member in store["squad_members"]:
        member["payment_status"] = "PAID"
        member["paid_amount_inr"] = 199

    resp = client.post("/api/squads/MYST-5555/cancel")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "CANCELLED_DINECASH"
    assert body["credited_dinecash_inr"] == 179
    assert body["new_dinecash_balance_inr"] == 179
    assert store["squad_rooms"][0]["status"] == "CANCELLED_DINECASH"
    assert all(m["payment_status"] == "REFUNDED" for m in store["squad_members"])
