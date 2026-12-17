"""FastAPI entry point for the Swiggy MysteryTable backend."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import settings
from routers.health import router as health_router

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
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Log masked startup configuration and manage app lifecycle."""
    logger.info(
        "Starting Swiggy MysteryTable API | env=%s | cors=%s | supabase=%s (configured=%s) | "
        "mcp_transport=%s | dineout_mcp=%s | scenes_mcp=%s | gemini_model=%s (configured=%s) | demo_controls=%s",
        settings.APP_ENV,
        settings.cors_origins_list,
        _mask_url(settings.SUPABASE_URL),
        settings.is_supabase_configured,
        settings.SWIGGY_MCP_TRANSPORT,
        _mask_url(settings.SWIGGY_DINEOUT_MCP_URL),
        _mask_url(settings.SWIGGY_SCENES_MCP_URL),
        settings.GEMINI_MODEL,
        settings.is_gemini_configured,
        settings.ENABLE_DEMO_CONTROLS,
    )
    yield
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
