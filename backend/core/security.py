"""FastAPI JWT verification and verified-student dependencies."""

import asyncio
import time
from typing import Any

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from core.campus import (
    DEFAULT_CAMPUS_ID,
    derive_display_name,
    extract_email_domain,
    is_academic_email,
    resolve_campus_hub,
)
from core.config import settings
from core.supabase_admin import get_supabase_admin
from models.schemas import StudentProfileOut

_bearer_scheme = HTTPBearer(auto_error=False)
_jwks_cache: dict[str, Any] = {"keys": None, "fetched_at": 0.0}
_JWKS_TTL_SECONDS = 300.0


def _auth_error(http_status: int, code: str, message: str) -> HTTPException:
    return HTTPException(
        status_code=http_status,
        detail={"error": {"code": code, "message": message}},
    )


def extract_bearer_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> str:
    """Extract Bearer token from Authorization header or raise 401 UNAUTHENTICATED."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "UNAUTHENTICATED",
            "Missing or invalid Authorization Bearer token.",
        )
    return credentials.credentials.strip()


def _fetch_jwks_sync() -> list[dict[str, Any]]:
    """Fetch Supabase JWKS public keys for asymmetric JWT verification."""
    now = time.monotonic()
    if _jwks_cache["keys"] is not None and (now - _jwks_cache["fetched_at"]) < _JWKS_TTL_SECONDS:
        return _jwks_cache["keys"]

    base_url = settings.SUPABASE_URL.strip().rstrip("/")
    if not base_url:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_OR_EXPIRED_TOKEN",
            "Supabase URL is not configured for JWKS verification.",
        )

    jwks_url = f"{base_url}/auth/v1/.well-known/jwks.json"
    try:
        resp = httpx.get(jwks_url, timeout=5.0)
        resp.raise_for_status()
        keys = resp.json().get("keys", [])
    except Exception as exc:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_OR_EXPIRED_TOKEN",
            f"Unable to fetch JWKS for token verification: {type(exc).__name__}",
        ) from exc

    _jwks_cache["keys"] = keys
    _jwks_cache["fetched_at"] = now
    return keys


async def verify_supabase_jwt(token: str = Depends(extract_bearer_token)) -> dict[str, Any]:
    """Verify Supabase JWT (HS256 secret or JWKS asymmetric key) and return claims."""
    try:
        header = jwt.get_unverified_header(token)
    except JWTError as exc:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_OR_EXPIRED_TOKEN",
            "Malformed JWT header.",
        ) from exc

    alg = str(header.get("alg", "HS256")).upper()

    try:
        if alg == "HS256":
            secret = settings.SUPABASE_JWT_SECRET.strip()
            if not secret:
                raise _auth_error(
                    status.HTTP_401_UNAUTHORIZED,
                    "INVALID_OR_EXPIRED_TOKEN",
                    "SUPABASE_JWT_SECRET is not configured.",
                )
            claims = jwt.decode(
                token,
                secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
        elif alg in {"ES256", "RS256"}:
            keys = await asyncio.to_thread(_fetch_jwks_sync)
            kid = header.get("kid")
            signing_key = next((k for k in keys if k.get("kid") == kid), None) if kid else None
            if signing_key is None and keys:
                signing_key = keys[0]
            if signing_key is None:
                raise _auth_error(
                    status.HTTP_401_UNAUTHORIZED,
                    "INVALID_OR_EXPIRED_TOKEN",
                    "No matching JWKS key found for token.",
                )
            claims = jwt.decode(
                token,
                signing_key,
                algorithms=[alg],
                audience="authenticated",
            )
        else:
            raise _auth_error(
                status.HTTP_401_UNAUTHORIZED,
                "INVALID_OR_EXPIRED_TOKEN",
                f"Unsupported JWT algorithm: {alg}",
            )
    except HTTPException:
        raise
    except JWTError as exc:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_OR_EXPIRED_TOKEN",
            "Invalid or expired authentication token.",
        ) from exc

    sub = claims.get("sub")
    email = claims.get("email")
    if not sub or not email:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_OR_EXPIRED_TOKEN",
            "Token missing required subject or email claims.",
        )

    return claims


def _fetch_or_provision_profile(claims: dict[str, Any]) -> StudentProfileOut:
    """Load student_profiles row by sub, or auto-provision if missing."""
    admin = get_supabase_admin()
    user_id = str(claims["sub"])
    email = str(claims["email"]).strip().lower()

    res = (
        admin.table("student_profiles")
        .select(
            "id, email, display_name, college_domain, campus_id, "
            "is_verified, monthly_rerolls_remaining, dinecash_balance_inr"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    if res.data and isinstance(res.data[0], dict):
        return StudentProfileOut.model_validate(res.data[0])

    user_meta = claims.get("user_metadata") or {}
    campus_id = resolve_campus_hub(user_meta.get("campus_id")).campus_id if isinstance(user_meta, dict) else DEFAULT_CAMPUS_ID
    display_name = (
        str(user_meta.get("display_name")).strip()
        if isinstance(user_meta, dict) and user_meta.get("display_name")
        else derive_display_name(email)
    )
    domain = extract_email_domain(email)
    verified = is_academic_email(email)

    inserted = (
        admin.table("student_profiles")
        .upsert(
            {
                "id": user_id,
                "email": email,
                "display_name": display_name,
                "college_domain": domain,
                "campus_id": campus_id,
                "is_verified": verified,
                "monthly_rerolls_remaining": 1,
                "dinecash_balance_inr": 0,
            },
            on_conflict="id",
        )
        .execute()
    )
    if inserted.data and isinstance(inserted.data[0], dict):
        return StudentProfileOut.model_validate(inserted.data[0])

    return StudentProfileOut(
        id=user_id,
        email=email,
        display_name=display_name,
        college_domain=domain,
        campus_id=campus_id,
        is_verified=verified,
        monthly_rerolls_remaining=1,
        dinecash_balance_inr=0,
    )


async def get_current_student(
    claims: dict[str, Any] = Depends(verify_supabase_jwt),
) -> StudentProfileOut:
    """Resolve authenticated student profile from Supabase."""
    return await asyncio.to_thread(_fetch_or_provision_profile, claims)


async def require_verified_student(
    student: StudentProfileOut = Depends(get_current_student),
) -> StudentProfileOut:
    """Enforce verified college email status before allowing protected API access."""
    if not student.is_verified:
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "STUDENT_NOT_VERIFIED",
            "Verified college email required to access MysteryTable.",
        )
    return student
