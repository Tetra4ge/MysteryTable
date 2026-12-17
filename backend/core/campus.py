"""Shared campus domain validation and campus hub coordinate helpers."""

import re
from dataclasses import dataclass

from core.config import settings

ACADEMIC_SUFFIX_RE = re.compile(r"(\.edu|\.ac\.in|\.edu\.in)$", re.IGNORECASE)
DEFAULT_CAMPUS_ID = "blr-koramangala"


@dataclass(frozen=True)
class CampusHub:
    """Campus cluster metadata used for room creation and MCP radius queries."""

    campus_id: str
    name: str
    lat: float
    lng: float


CAMPUS_HUBS: dict[str, CampusHub] = {
    "blr-koramangala": CampusHub(
        campus_id="blr-koramangala",
        name="Koramangala / Indiranagar",
        lat=12.9352,
        lng=77.6245,
    ),
    "blr-hsr": CampusHub(
        campus_id="blr-hsr",
        name="HSR / Bellandur",
        lat=12.9116,
        lng=77.6474,
    ),
    "del-north-campus": CampusHub(
        campus_id="del-north-campus",
        name="North Campus",
        lat=28.6880,
        lng=77.2111,
    ),
}


def extract_email_domain(email: str) -> str:
    """Return the normalized lowercase domain part of an email address."""
    cleaned = email.strip().lower()
    if "@" not in cleaned:
        return ""
    return cleaned.rsplit("@", 1)[-1]


def is_academic_domain(domain: str) -> bool:
    """Return True if domain matches academic suffixes or the configured allowlist."""
    normalized = domain.strip().lower()
    if not normalized:
        return False
    if ACADEMIC_SUFFIX_RE.search(normalized):
        return True
    return normalized in settings.allowed_campus_domains_list


def is_academic_email(email: str) -> bool:
    """Return True if email belongs to an allowed academic domain."""
    cleaned = email.strip().lower()
    if "@" not in cleaned or cleaned.startswith("@"):
        return False
    return is_academic_domain(extract_email_domain(cleaned))


def derive_display_name(email: str) -> str:
    """Generate a clean fallback display name from an email local-part."""
    local = email.strip().split("@", 1)[0]
    cleaned = re.sub(r"[._-]+", " ", local).strip()
    return cleaned.title() if cleaned else "Campus Student"


def resolve_campus_hub(campus_id: str | None) -> CampusHub:
    """Resolve a campus_id to a known CampusHub, falling back to Koramangala."""
    if campus_id and campus_id in CAMPUS_HUBS:
        return CAMPUS_HUBS[campus_id]
    return CAMPUS_HUBS[DEFAULT_CAMPUS_ID]
