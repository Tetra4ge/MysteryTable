"""Unit tests for Phase 4 clue masking, AES-GCM vault, coordinate jitter, and yield scoring."""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest
from cryptography.exceptions import InvalidTag

from core.config import Settings
from mcp_client.dineout_tools import haversine_km
from mcp_client.swiggy_connector import SwiggyMcpConnector
from services.clue_masker import (
    compute_reveal_at,
    decrypt_venue_payload,
    encrypt_venue_payload,
    generate_mystery_token,
    jitter_coordinates,
    sanitize_clues,
)
from services.yield_matcher import (
    NoEligibleVenuesError,
    compute_dietary_split,
    compute_leading_vibe,
    run_yield_match,
)


def test_aes_gcm_roundtrip_and_tamper_rejection() -> None:
    payload = {
        "venue_id": "1450311",
        "name": "Baci Baci Osteria",
        "address": "Koramangala 4th Block, Bengaluru",
        "lat": 12.933931,
        "lng": 77.626231,
        "veg_combo_items": ["2x Peri-Peri Paneer Bowl"],
    }
    key = "unit-test-mystery-vault-secret-key-32"

    sealed = encrypt_venue_payload(payload, vault_key=key)
    assert "Baci" not in sealed
    assert decrypt_venue_payload(sealed, vault_key=key) == payload

    # Flip a character in ciphertext to confirm authentication tag rejects tampering
    tampered_char = "A" if sealed[-2] != "A" else "B"
    tampered = sealed[:-2] + tampered_char + sealed[-1]
    with pytest.raises((InvalidTag, ValueError)):
        decrypt_venue_payload(tampered, vault_key=key)


def test_jitter_coordinates_monte_carlo_bounds() -> None:
    exact_lat, exact_lng = 12.9339314, 77.6262305
    for _ in range(1000):
        zone = jitter_coordinates(exact_lat, exact_lng)
        offset_m = haversine_km(exact_lat, exact_lng, zone.anchor_lat, zone.anchor_lng) * 1000.0
        assert zone.radius_meters == 950
        assert 340.0 <= offset_m <= 660.0
        assert offset_m < zone.radius_meters


def test_clue_sanitizer_strips_venue_name_and_street_tokens() -> None:
    raw_clues = [
        "Try Third Wave signature cold brews near 80 Feet Road!",
        "Known for cozy Koramangala 4th Block vibes",
        "4.4★ student-favorite hangout with crisp sliders",
    ]
    cleaned = sanitize_clues(
        raw_clues=raw_clues,
        venue_name="Third Wave Coffee Roasters",
        address="80 Feet Road, Koramangala 4th Block, Bengaluru",
        locality="Koramangala",
        rating=4.4,
        distance_km=1.4,
        vibe_tag="Chill Aesthetic Cafe",
        cuisines=["Coffee", "Continental"],
    )

    joined = " ".join(cleaned).lower()
    assert len(cleaned) >= 3
    for forbidden in ("third", "wave", "80", "koramangala", "4th"):
        assert forbidden not in joined
    assert any("4.4★ student-favorite hangout" in c for c in cleaned)


def test_compute_reveal_at_and_token_generation() -> None:
    slot = datetime(2026, 12, 18, 10, 30, tzinfo=timezone.utc)
    assert compute_reveal_at(slot, distance_km=1.5) == datetime(2026, 12, 18, 9, 45, tzinfo=timezone.utc)
    assert compute_reveal_at(slot, distance_km=4.2, commute_guard_t60=True) == datetime(
        2026, 12, 18, 9, 30, tzinfo=timezone.utc
    )
    tok1 = generate_mystery_token()
    tok2 = generate_mystery_token()
    assert tok1.startswith("mtok_")
    assert tok1 != tok2


def test_squad_tallies_dietary_and_host_tiebreaker() -> None:
    members = [
        {"user_id": "host-1", "dietary_pref": "VEG", "vibe_vote": "Rooftop Hangout"},
        {"user_id": "u2", "dietary_pref": "NON_VEG", "vibe_vote": "Chill Aesthetic Cafe"},
        {"user_id": "u3", "dietary_pref": "NON_VEG", "vibe_vote": None},
    ]
    assert compute_dietary_split(members) == (1, 2)
    assert compute_leading_vibe(members, host_id="host-1", default_vibe="Chill Aesthetic Cafe") == "Rooftop Hangout"


@pytest.mark.asyncio
async def test_run_yield_match_respects_exclusions_and_raises_422_condition() -> None:
    settings = Settings(
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-key",
        GEMINI_API_KEY="",
        ENABLE_MCP_REPLAY_FALLBACK=True,
        MYSTERY_VAULT_KEY="unit-test-mystery-vault-secret-key-32",
    )
    connector = SwiggyMcpConnector(settings=settings, trace_callback=AsyncMock())
    room = {
        "id": "00000000-0000-0000-0000-000000000001",
        "campus_id": "blr-koramangala",
        "campus_lat": 12.9352,
        "campus_lng": 77.6245,
        "squad_size": 4,
        "budget_tier_inr": 199,
        "vibe_tag": "Chill Aesthetic Cafe",
        "host_id": "u1",
        "slot_time": "2026-12-18T16:00:00+05:30",
        "excluded_venue_ids": ["1450311", "1219250", "1054817", "1000559"],
    }
    members = [
        {"user_id": "u1", "dietary_pref": "VEG", "vibe_vote": "Chill Aesthetic Cafe"},
        {"user_id": "u2", "dietary_pref": "NON_VEG", "vibe_vote": "Chill Aesthetic Cafe"},
    ]

    with patch("services.yield_matcher.settings", settings):
        with pytest.raises(NoEligibleVenuesError) as exc_info:
            await run_yield_match(connector, room, members)
    assert len(exc_info.value.suggestions) >= 1
