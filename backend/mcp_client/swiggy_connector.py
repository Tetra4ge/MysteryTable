"""Swiggy Dineout & Scenes MCP session manager with timeout & snapshot replay fallback."""

from __future__ import annotations

import asyncio
import importlib
import json
import logging
import time
from pathlib import Path
from typing import Any, Awaitable, Callable, Literal, cast

from mcp import types

from core.config import Settings, settings as default_settings
from mcp_client.preflight import (
    EXPECTED_TOOLS,
    SNAPSHOTS_DIR,
    extract_tool_payload,
    open_mcp_session,
)
from models.schemas import McpToolExecution

logger = logging.getLogger("mysterytable.mcp")

McpServerName = Literal["swiggy-dineout", "swiggy-scenes"]
TraceCallback = Callable[[str, McpToolExecution], Awaitable[None]]


def _extract_combined_payload(result: types.CallToolResult | Any) -> dict[str, Any]:
    """Normalize MCP CallToolResult across structured_content and TextContent blocks."""
    structured = getattr(result, "structured_content", None)
    text_payload = extract_tool_payload(
        # Build a lightweight view ignoring structured_content so we also inspect content blocks
        type("_TextOnly", (), {"structured_content": None, "content": getattr(result, "content", None)})()
    )

    if isinstance(structured, dict):
        merged = dict(structured)
        if isinstance(text_payload, dict) and text_payload:
            for key, val in text_payload.items():
                if key not in merged:
                    merged[key] = val
        elif isinstance(text_payload, list) and text_payload and "items" not in merged:
            merged["items"] = text_payload
        return merged

    if isinstance(structured, list):
        return {"items": structured}

    if isinstance(text_payload, dict):
        return text_payload
    if isinstance(text_payload, list):
        return {"items": text_payload}
    if text_payload is None:
        return {}
    return {"value": text_payload}


def _format_exception(exc: BaseException) -> str:
    """Unwrap anyio ExceptionGroup/BaseExceptionGroup into a concise error reason."""
    if isinstance(exc, BaseExceptionGroup) and exc.exceptions:
        inner = exc.exceptions[0]
        return _format_exception(inner)
    return f"{type(exc).__name__}: {exc}"


def _extract_venue_id_arg(arguments: dict[str, Any]) -> str:
    """Resolve restaurant/venue identifier across camelCase and snake_case keys."""
    for key in ("restaurantId", "restaurant_id", "venue_id", "id"):
        val = arguments.get(key)
        if val is not None and str(val).strip():
            return str(val).strip()
    return ""


class SwiggyMcpConnector:
    """Transport-agnostic Swiggy MCP client with trace logging and snapshot fallback."""

    def __init__(
        self,
        settings: Settings | None = None,
        snapshots_dir: Path | None = None,
        trace_callback: TraceCallback | None = None,
    ) -> None:
        self.settings = settings or default_settings
        self.snapshots_dir = snapshots_dir or SNAPSHOTS_DIR
        self._trace_callback = trace_callback
        self._tool_cache: dict[McpServerName, list[str]] = {}
        self._replay_only = False

    def replay_only(self) -> "SwiggyMcpConnector":
        """Return a connector that answers every tool call from the saved snapshot."""
        twin = SwiggyMcpConnector(self.settings, self.snapshots_dir, self._trace_callback)
        twin._replay_only = True
        return twin

    def _server_url(self, server: McpServerName) -> str:
        if server == "swiggy-dineout":
            return self.settings.SWIGGY_DINEOUT_MCP_URL.strip()
        return self.settings.SWIGGY_SCENES_MCP_URL.strip()

    def _load_snapshot_file(self, server: McpServerName, campus_id: str) -> dict[str, Any]:
        """Load campus-specific snapshot JSON, falling back to city default then Koramangala."""
        prefix = "dineout" if server == "swiggy-dineout" else "scenes"
        slug = campus_id.strip().replace("-", "_") or "blr_koramangala"
        candidates = [
            self.snapshots_dir / f"{prefix}_{slug}.json",
        ]
        if slug.startswith("cbe_") or "coimbatore" in slug:
            candidates.append(self.snapshots_dir / f"{prefix}_cbe_peelamedu.json")
        if slug.startswith("erd_") or "erode" in slug:
            candidates.append(self.snapshots_dir / f"{prefix}_erd_broughroad.json")
        if slug.startswith("hyd_") or "hyderabad" in slug:
            candidates.append(self.snapshots_dir / f"{prefix}_hyd_gachibowli.json")
        candidates.append(self.snapshots_dir / f"{prefix}_blr_koramangala.json")
        for path in candidates:
            if path.exists():
                raw = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    return raw
        raise FileNotFoundError(
            f"No MCP fallback snapshot found for server={server} campus_id={campus_id} in {self.snapshots_dir}"
        )

    def _slice_snapshot_for_tool(
        self,
        server: McpServerName,
        tool_name: str,
        arguments: dict[str, Any],
        campus_id: str,
    ) -> dict[str, Any]:
        snapshot = self._load_snapshot_file(server, campus_id)
        venue_id = _extract_venue_id_arg(arguments)

        if tool_name == "search_restaurants_dineout":
            payload = snapshot.get("search_restaurants_dineout")
            return payload if isinstance(payload, dict) else {"restaurants": payload or []}

        if tool_name == "get_available_slots":
            slots_map = snapshot.get("slots_by_venue")
            if isinstance(slots_map, dict):
                entry = slots_map.get(venue_id)
                if isinstance(entry, dict):
                    return entry
                if isinstance(entry, list):
                    return {"restaurantId": venue_id, "slots": entry}
            return {"restaurantId": venue_id, "slots": []}

        if tool_name == "get_restaurant_details":
            details_map = snapshot.get("details_by_venue")
            if isinstance(details_map, dict):
                entry = details_map.get(venue_id)
                if isinstance(entry, dict):
                    return entry
            return {"restaurantId": venue_id, "offers": []}

        if tool_name == "get_restaurant_offers":
            offers_map = snapshot.get("offers_by_venue")
            if isinstance(offers_map, dict):
                entry = offers_map.get(venue_id)
                if isinstance(entry, dict):
                    return entry
                if isinstance(entry, list):
                    return {"restaurantId": venue_id, "offers": entry}
            details_map = snapshot.get("details_by_venue")
            if isinstance(details_map, dict) and venue_id in details_map:
                det = details_map[venue_id]
                if isinstance(det, dict):
                    return {"restaurantId": venue_id, "offers": det.get("offers", [])}
            return {"restaurantId": venue_id, "offers": []}

        if tool_name == "discover_events":
            payload = snapshot.get("discover_events")
            return payload if isinstance(payload, dict) else {"events": payload or []}

        if tool_name == "get_event_details":
            event_id = str(arguments.get("eventId") or arguments.get("event_id") or "")
            discover_block = snapshot.get("discover_events")
            events = discover_block.get("events", []) if isinstance(discover_block, dict) else []
            for ev in events:
                if isinstance(ev, dict) and str(ev.get("eventId", "")) == event_id:
                    return ev
            return {"eventId": event_id}

        raw_tool = snapshot.get(tool_name)
        return raw_tool if isinstance(raw_tool, dict) else {"data": raw_tool}

    async def _emit_trace(self, room_id: str | None, execution: McpToolExecution) -> None:
        if not room_id:
            return
        if self._trace_callback is not None:
            await self._trace_callback(room_id, execution)
            return
        try:
            trace_mod = importlib.import_module("services.trace_logger")
            record_fn = cast(
                TraceCallback | None,
                getattr(trace_mod, "record_mcp_trace", None),
            )
            if record_fn is not None:
                await record_fn(room_id, execution)
        except ModuleNotFoundError:
            # trace_logger is implemented in Step 5 of Phase 3
            return
        except Exception as exc:
            logger.warning("Failed to record MCP trace for room=%s: %s", room_id, exc)

    async def list_server_tools(
        self,
        server: McpServerName,
        timeout_seconds: float = 8.0,
    ) -> list[str]:
        """Discover tool names from a Swiggy MCP server (cached per connector lifetime)."""
        if server in self._tool_cache:
            return self._tool_cache[server]

        url = self._server_url(server)
        try:
            async with asyncio.timeout(timeout_seconds):
                async with open_mcp_session(
                    url=url,
                    transport=self.settings.SWIGGY_MCP_TRANSPORT,
                    auth_token=self.settings.SWIGGY_MCP_AUTH_TOKEN,
                    timeout_seconds=timeout_seconds,
                ) as session:
                    listed = await session.list_tools()
                    names = [tool.name for tool in (listed.tools or [])]
                    self._tool_cache[server] = names
                    return names
        except Exception as exc:
            if self.settings.ENABLE_MCP_REPLAY_FALLBACK:
                logger.warning(
                    "MCP list_tools fallback for server=%s (%s: %s)",
                    server,
                    type(exc).__name__,
                    exc,
                )
                return list(EXPECTED_TOOLS.get(server, ()))
            raise

    async def call_tool(
        self,
        server: McpServerName,
        tool_name: str,
        arguments: dict[str, Any],
        room_id: str | None = None,
        campus_id: str = "blr-koramangala",
        timeout_seconds: float = 8.0,
    ) -> tuple[dict[str, Any], McpToolExecution]:
        """Invoke a Swiggy MCP tool with timeout guard, trace recording, and replay fallback."""
        started = time.perf_counter()
        url = self._server_url(server)

        try:
            if self._replay_only:
                raise RuntimeError("Live results were incomplete; replaying the whole match.")
            if not url:
                raise ValueError(f"MCP URL is not configured for server={server}.")

            async with asyncio.timeout(timeout_seconds):
                async with open_mcp_session(
                    url=url,
                    transport=self.settings.SWIGGY_MCP_TRANSPORT,
                    auth_token=self.settings.SWIGGY_MCP_AUTH_TOKEN,
                    timeout_seconds=timeout_seconds,
                ) as session:
                    result = await session.call_tool(tool_name, arguments=arguments)

            if getattr(result, "is_error", False) or getattr(result, "isError", False):
                err_payload = _extract_combined_payload(result)
                raise RuntimeError(
                    f"MCP tool '{tool_name}' returned error: {err_payload.get('raw_text') or err_payload}"
                )

            payload = _extract_combined_payload(result)
            latency_ms = round((time.perf_counter() - started) * 1000)
            execution = McpToolExecution(
                mcp_server=server,
                tool_name=tool_name,
                request_payload=arguments,
                response_payload=payload,
                latency_ms=latency_ms,
                is_cached_replay=False,
            )
            await self._emit_trace(room_id, execution)
            return payload, execution

        except Exception as exc:
            if not self.settings.ENABLE_MCP_REPLAY_FALLBACK:
                raise

            reason = _format_exception(exc)
            logger.warning(
                "Falling back to MCP snapshot replay | server=%s tool=%s reason=%s",
                server,
                tool_name,
                reason,
            )
            replay_payload = self._slice_snapshot_for_tool(
                server=server,
                tool_name=tool_name,
                arguments=arguments,
                campus_id=campus_id,
            )
            latency_ms = round((time.perf_counter() - started) * 1000)
            execution = McpToolExecution(
                mcp_server=server,
                tool_name=tool_name,
                request_payload=arguments,
                response_payload=replay_payload,
                latency_ms=latency_ms,
                is_cached_replay=True,
                fallback_reason=reason,
            )
            await self._emit_trace(room_id, execution)
            return replay_payload, execution

    async def close(self) -> None:
        """Clear cached discovery state during FastAPI shutdown."""
        self._tool_cache.clear()
