"""FastAPI entry point for the Swiggy MysteryTable backend."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from core.config import settings
from mcp_client import SwiggyMcpConnector
from mcp_client.preflight import validate_snapshots
from routers.auth import router as auth_router
from routers.health import router as health_router
from routers.reveals import router as reveals_router
from routers.squads import router as squads_router
from routers.traces import router as traces_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("mysterytable.api")


def _mask_url(raw_url: str) -> str:
    """Mask host details in URLs before writing startup logs."""
    cleaned = raw_url.strip()
    if not cleaned:
        return "<unset>"
    parsed = urlparse(cleaned)
    host = parsed.hostname or ""
    if len(host) > 8:
        masked_host = f"{host[:4]}***{host[-4:]}"
    elif host:
        masked_host = "***"
    else:
        return "<configured>"
    scheme = parsed.scheme or "https"
    path = parsed.path if parsed.path not in ("", "/") else ""
    return f"{scheme}://{masked_host}{path}"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Initialize MCP connector, log masked startup configuration, and manage shutdown."""
    connector = SwiggyMcpConnector(settings=settings)
    app.state.swiggy_mcp = connector
    snapshot_summary = validate_snapshots()

    logger.info(
        "Starting Swiggy MysteryTable API | env=%s | cors=%s | supabase=%s (configured=%s) | "
        "mcp_transport=%s | dineout_mcp=%s | scenes_mcp=%s | mcp_snapshots=%s | gemini_model=%s (configured=%s) | demo_controls=%s",
        settings.APP_ENV,
        settings.cors_origins_list,
        _mask_url(settings.SUPABASE_URL),
        settings.is_supabase_configured,
        settings.SWIGGY_MCP_TRANSPORT,
        _mask_url(settings.SWIGGY_DINEOUT_MCP_URL),
        _mask_url(settings.SWIGGY_SCENES_MCP_URL),
        snapshot_summary.get("count", 0),
        settings.GEMINI_MODEL,
        settings.is_gemini_configured,
        settings.ENABLE_DEMO_CONTROLS,
    )
    try:
        yield
    finally:
        await connector.close()
        logger.info("Shutting down Swiggy MysteryTable API")


app = FastAPI(
    title="Swiggy MysteryTable API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth_router)
app.include_router(squads_router)
app.include_router(traces_router)
app.include_router(reveals_router)


@app.exception_handler(HTTPException)
async def structured_http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    """Unwrap structured {"error": ...} HTTPException details to match ErrorResponse."""
    if isinstance(exc.detail, dict) and "error" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": f"HTTP_{exc.status_code}", "message": str(exc.detail)}},
    )
