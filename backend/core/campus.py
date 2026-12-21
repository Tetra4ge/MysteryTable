"""Shared campus domain validation and campus hub coordinate helpers."""

import re
from dataclasses import dataclass

from core.config import settings

ACADEMIC_SUFFIX_RE = re.compile(r"(\.edu|\.ac\.in|\.edu\.in)$", re.IGNORECASE)
CUSTOM_CAMPUS_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,48}$")
DEFAULT_CAMPUS_ID = "blr-koramangala"


@dataclass(frozen=True)
class CampusHub:
    """Campus cluster metadata used for room creation and MCP radius queries."""

    campus_id: str
    name: str
    city: str
    lat: float
    lng: float
    colleges_hint: str = ""


CAMPUS_HUBS: dict[str, CampusHub] = {
    "cbe-peelamedu": CampusHub(
        campus_id="cbe-peelamedu",
        name="Peelamedu / Hope College",
        city="Coimbatore",
        lat=11.0246,
        lng=77.0028,
        colleges_hint="PSG Tech, CIT, KG College, Hindustan",
    ),
    "cbe-rspuram": CampusHub(
        campus_id="cbe-rspuram",
        name="RS Puram / Race Course",
        city="Coimbatore",
        lat=11.0072,
        lng=76.9516,
        colleges_hint="GCT, Bharathiar, Race Course, Brookefields",
    ),
    "erd-broughroad": CampusHub(
        campus_id="erd-broughroad",
        name="Brough Road / Central Erode",
        city="Erode",
        lat=11.3395,
        lng=77.7204,
        colleges_hint="Erode Arts, Vasavi, Reliance Mall",
    ),
    "erd-thindal": CampusHub(
        campus_id="erd-thindal",
        name="Perundurai Rd / Thindal",
        city="Erode",
        lat=11.3250,
        lng=77.6900,
        colleges_hint="Velalar Tech, Kongu, Nandha",
    ),
    "blr-koramangala": CampusHub(
        campus_id="blr-koramangala",
        name="Koramangala / Indiranagar",
        city="Bengaluru",
        lat=12.9352,
        lng=77.6245,
        colleges_hint="Christ, Jyoti Nivas, St. Joseph's",
    ),
    "blr-hsr": CampusHub(
        campus_id="blr-hsr",
        name="HSR / Bellandur",
        city="Bengaluru",
        lat=12.9116,
        lng=77.6474,
        colleges_hint="IIIT-B, Krupanidhi, New Horizon",
    ),
    "del-north-campus": CampusHub(
        campus_id="del-north-campus",
        name="North Campus",
        city="Delhi",
        lat=28.6880,
        lng=77.2111,
        colleges_hint="SRCC, St. Stephen's, Hansraj, Hindu",
    ),
    "hyd-gachibowli": CampusHub(
        campus_id="hyd-gachibowli",
        name="Gachibowli / Madhapur",
        city="Hyderabad",
        lat=17.4456,
        lng=78.3497,
        colleges_hint="IIIT-H, UoH, ISB, CBIT",
    ),
    "hyd-jubileehills": CampusHub(
        campus_id="hyd-jubileehills",
        name="Jubilee / Banjara Hills",
        city="Hyderabad",
        lat=17.4230,
        lng=78.4260,
        colleges_hint="St. Francis, Little Flower, Nizam, Villa Marie",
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


def sanitize_campus_id(campus_id: str | None) -> str:
    """Preserve valid custom campus slugs; fall back to default for invalid values."""
    if not campus_id:
        return DEFAULT_CAMPUS_ID
    cleaned = campus_id.strip().lower()
    if cleaned in CAMPUS_HUBS:
        return cleaned
    if cleaned.startswith("custom-") and CUSTOM_CAMPUS_ID_RE.match(cleaned):
        return cleaned
    return DEFAULT_CAMPUS_ID
