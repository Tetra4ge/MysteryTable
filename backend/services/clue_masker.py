"""Cryptographic venue sealing, coordinate jittering, and anti-spoiler clue sanitization."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import math
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from core.config import settings
from models.schemas import BlurredZone

logger = logging.getLogger("mysterytable.services.clue_masker")

_RNG = secrets.SystemRandom()

_GENERIC_BOILERPLATE_TOKENS = frozenset(
    {
        "cafe",
        "coffee",
        "kitchen",
        "restaurant",
        "bistro",
        "lounge",
        "rooftop",
        "house",
        "roasters",
        "roastery",
        "bakery",
        "dining",
        "table",
        "road",
        "street",
        "avenue",
        "lane",
        "main",
        "cross",
        "block",
        "phase",
        "stage",
        "sector",
        "floor",
        "near",
        "opposite",
        "beside",
        "next",
        "bengaluru",
        "bangalore",
        "karnataka",
        "india",
        "delhi",
        "mumbai",
        "with",
        "from",
        "this",
        "that",
    }
)


def _resolve_vault_key(vault_key: str | None = None) -> bytes:
    """Resolve a 32-byte AES-256 key from exact 32-byte base64 or arbitrary secret string."""
    raw = (vault_key if vault_key is not None else settings.MYSTERY_VAULT_KEY).strip()
    if not raw:
        raise RuntimeError("MYSTERY_VAULT_KEY is not configured in backend/.env.")
    if "replace-with" in raw:
        if settings.APP_ENV != "development":
            raise RuntimeError("MYSTERY_VAULT_KEY uses a placeholder value in non-development mode.")
        logger.warning("MYSTERY_VAULT_KEY is using a placeholder in development; replace it in backend/.env.")

    try:
        padded = raw + "=" * (-len(raw) % 4)
        decoded = base64.urlsafe_b64decode(padded.encode("ascii"))
        if len(decoded) == 32:
            return decoded
    except Exception:
        pass

    return hashlib.sha256(raw.encode("utf-8")).digest()


def encrypt_venue_payload(payload: dict[str, Any], vault_key: str | None = None) -> str:
    """Seal true venue identity and combo breakdown with AES-256-GCM."""
    key = _resolve_vault_key(vault_key)
    nonce = os.urandom(12)
    plaintext = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    ciphertext = AESGCM(key).encrypt(nonce, plaintext, None)
    return base64.urlsafe_b64encode(nonce + ciphertext).decode("ascii")


def decrypt_venue_payload(token_blob: str, vault_key: str | None = None) -> dict[str, Any]:
    """Decrypt AES-256-GCM venue payload (invoked only after T-45 reveal gate)."""
    key = _resolve_vault_key(vault_key)
    raw = base64.urlsafe_b64decode(token_blob.encode("ascii"))
    if len(raw) < 13:
        raise ValueError("Encrypted mystery payload is malformed or truncated.")
    nonce, ciphertext = raw[:12], raw[12:]
    plaintext = AESGCM(key).decrypt(nonce, ciphertext, None)
    decoded = json.loads(plaintext.decode("utf-8"))
    if not isinstance(decoded, dict):
        raise ValueError("Decrypted mystery payload must be a JSON object.")
    return decoded


def generate_mystery_token() -> str:
    """Generate an opaque non-identifying mystery pass token."""
    return f"mtok_{secrets.token_hex(6)}"


def jitter_coordinates(exact_lat: float, exact_lng: float) -> BlurredZone:
    """Offset map circle anchor 350m–650m away from true venue inside a 950m zone."""
    theta = _RNG.uniform(0.0, 2.0 * math.pi)
    distance_m = _RNG.uniform(350.0, 650.0)

    delta_lat = (distance_m * math.cos(theta)) / 111_320.0
    cos_lat = max(0.1, math.cos(math.radians(exact_lat)))
    delta_lng = (distance_m * math.sin(theta)) / (111_320.0 * cos_lat)

    return BlurredZone(
        anchor_lat=round(exact_lat + delta_lat, 6),
        anchor_lng=round(exact_lng + delta_lng, 6),
        radius_meters=950,
    )


def _extract_forbidden_tokens(venue_name: str, address: str, locality: str) -> set[str]:
    """Extract identifying words and street numbers that must never appear in clues."""
    tokens: set[str] = set()

    for word in re.findall(r"[A-Za-z0-9]+", f"{venue_name} {address}".lower()):
        if word in _GENERIC_BOILERPLATE_TOKENS:
            continue
        if len(word) >= 4:
            tokens.add(word)

    # Also block street/block numbers from venue name or address (e.g. '80', '100', '4th')
    for num_tok in re.findall(r"\b\d+(?:st|nd|rd|th)?\b", f"{venue_name} {address}".lower()):
        if len(num_tok) >= 2:
            tokens.add(num_tok)

    # Block multi-word locality prefix only if distinct from generic city name
    for loc_word in re.findall(r"[A-Za-z]+", locality.lower()):
        if loc_word not in _GENERIC_BOILERPLATE_TOKENS and len(loc_word) >= 5:
            tokens.add(loc_word)

    return tokens


def sanitize_clues(
    raw_clues: list[str],
    venue_name: str,
    address: str,
    locality: str = "",
    rating: float = 4.3,
    distance_km: float = 2.5,
    commute_minutes: int | None = None,
    vibe_tag: str = "Chill Aesthetic Cafe",
    cuisines: list[str] | None = None,
) -> list[str]:
    """Strip any venue-identifying tokens from clues and guarantee 3 safe mystery clues."""
    forbidden = _extract_forbidden_tokens(venue_name, address, locality)
    safe_clues: list[str] = []

    for clue in raw_clues:
        cleaned = " ".join(clue.split()).strip()
        if not cleaned:
            continue
        lowered = cleaned.lower()
        leaked = any(
            re.search(rf"\b{re.escape(tok)}\b", lowered) or (len(tok) >= 5 and tok in lowered)
            for tok in forbidden
        )
        if not leaked and cleaned not in safe_clues:
            safe_clues.append(cleaned)

    eta = commute_minutes if commute_minutes is not None else max(5, round(distance_km * 4.5 + 3))
    cuisine_str = ", ".join((cuisines or ["Cafe Bites", "Craft Drinks"])[:2])
    fallback_pool = [
        f"{distance_km:.1f} km from campus (~{eta} min commute)",
        f"{rating:.1f}★ student-favorite {vibe_tag}",
        f"Known for {cuisine_str} • 100% all-inclusive squad combo",
    ]

    for fallback in fallback_pool:
        if len(safe_clues) >= 3:
            break
        if fallback not in safe_clues:
            safe_clues.append(fallback)

    return safe_clues[:4]


def compute_reveal_at(
    slot_time: datetime,
    distance_km: float = 0.0,
    commute_guard_t60: bool = False,
) -> datetime:
    """Compute server reveal timestamp (default T-45 mins prior to slot_time)."""
    aware_slot = (
        slot_time.replace(tzinfo=timezone.utc)
        if slot_time.tzinfo is None
        else slot_time.astimezone(timezone.utc)
    )
    lead_minutes = 60 if (commute_guard_t60 and distance_km > 3.5) else 45
    return aware_slot - timedelta(minutes=lead_minutes)


def build_signed_qr_payload(
    room_code: str,
    pax_count: int,
    veg_count: int,
    non_veg_count: int,
    budget_tier_inr: int,
    signing_secret: str | None = None,
) -> tuple[str, str]:
    """Build deterministic HMAC-SHA256 signed QR check-in payload for a locked squad pass."""
    secret = (signing_secret if signing_secret is not None else settings.QR_SIGNING_SECRET).strip()
    if not secret:
        raise RuntimeError("QR_SIGNING_SECRET is not configured in backend/.env.")

    raw = f"MYST|{room_code.strip().upper()}|{pax_count}PAX|{veg_count}V{non_veg_count}NV|{budget_tier_inr}"
    sig = hmac.new(
        secret.encode("utf-8"),
        raw.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:12]
    return f"{raw}|{sig}", sig


def verify_qr_payload(qr_payload: str, signing_secret: str | None = None) -> bool:
    """Verify an HMAC-SHA256 signed QR check-in payload."""
    parts = qr_payload.split("|")
    if len(parts) != 6 or parts[0] != "MYST":
        return False
    raw = "|".join(parts[:5])
    provided_sig = parts[5]
    secret = (signing_secret if signing_secret is not None else settings.QR_SIGNING_SECRET).strip()
    if not secret:
        return False
    expected_sig = hmac.new(
        secret.encode("utf-8"),
        raw.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:12]
    return hmac.compare_digest(provided_sig, expected_sig)
