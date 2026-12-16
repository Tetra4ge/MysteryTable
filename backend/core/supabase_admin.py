"""Service-role Supabase client singleton and connectivity health check."""

import asyncio
import time
from typing import Any

from supabase import Client, create_client

from core.config import settings

_supabase_admin_client: Client | None = None


def get_supabase_admin() -> Client:
    """Return a singleton service-role Supabase client."""
    global _supabase_admin_client
    if _supabase_admin_client is None:
        if not settings.is_supabase_configured:
            raise RuntimeError(
                "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env."
            )
        _supabase_admin_client = create_client(
            settings.SUPABASE_URL.strip(),
            settings.SUPABASE_SERVICE_ROLE_KEY.strip(),
        )
    return _supabase_admin_client


def _run_health_query() -> None:
    """Execute lightweight query against squad_rooms to confirm DB & schema readiness."""
    client = get_supabase_admin()
    client.table("squad_rooms").select("id").limit(1).execute()


async def check_supabase_health() -> dict[str, Any]:
    """Check Supabase PostgreSQL reachability with a 3-second timeout."""
    if not settings.is_supabase_configured:
        return {
            "status": "unconfigured",
            "detail": "SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.",
        }

    started = time.perf_counter()
    try:
        await asyncio.wait_for(asyncio.to_thread(_run_health_query), timeout=3.0)
        latency_ms = round((time.perf_counter() - started) * 1000)
        return {
            "status": "connected",
            "latency_ms": latency_ms,
        }
    except TimeoutError:
        return {
            "status": "error",
            "detail": "Supabase health probe timed out after 3000ms.",
        }
    except Exception as exc:
        # Expose only the exception type/safe message to prevent secret leakage.
        raw_msg = str(exc)
        safe_msg = raw_msg.splitlines()[0][:160] if raw_msg else type(exc).__name__
        if settings.SUPABASE_SERVICE_ROLE_KEY and settings.SUPABASE_SERVICE_ROLE_KEY in safe_msg:
            safe_msg = type(exc).__name__
        return {
            "status": "error",
            "detail": f"{type(exc).__name__}: {safe_msg}",
        }
