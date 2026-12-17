"""Health check endpoint verifying API, Supabase DB, and config readiness."""

from datetime import datetime

from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse

from core.config import settings
from core.supabase_admin import check_supabase_health
from mcp_client.preflight import validate_snapshots

router = APIRouter(tags=["health"])


@router.get("/health")
async def get_health(request: Request) -> JSONResponse:
    """Return service health, Supabase DB latency, and MCP/LLM config status."""
    db_check = await check_supabase_health()
    is_healthy = db_check.get("status") == "connected"
    snapshot_summary = validate_snapshots()

    payload = {
        "status": "ok" if is_healthy else "degraded",
        "service": "mysterytable-api",
        "environment": settings.APP_ENV,
        "timestamp": datetime.now().astimezone().isoformat(timespec="seconds"),
        "checks": {
            "supabase_db": db_check,
            "mcp_config": {
                "transport": settings.SWIGGY_MCP_TRANSPORT,
                "dineout_configured": bool(settings.SWIGGY_DINEOUT_MCP_URL.strip()),
                "scenes_configured": bool(settings.SWIGGY_SCENES_MCP_URL.strip()),
                "replay_fallback_enabled": settings.ENABLE_MCP_REPLAY_FALLBACK,
                "connector_initialized": getattr(request.app.state, "swiggy_mcp", None) is not None,
                "snapshots_ready": snapshot_summary.get("count", 0),
            },
            "llm_config": {
                "model": settings.GEMINI_MODEL,
                "configured": settings.is_gemini_configured,
            },
        },
    }

    return JSONResponse(
        content=payload,
        status_code=status.HTTP_200_OK if is_healthy else status.HTTP_503_SERVICE_UNAVAILABLE,
    )
