"""Persistent audit logger for Swiggy Dineout & Scenes MCP tool executions."""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from core.config import settings
from core.supabase_admin import get_supabase_admin
from models.schemas import McpToolExecution

logger = logging.getLogger("mysterytable.services.trace_logger")


def _insert_trace_sync(room_id: str, execution: McpToolExecution) -> None:
    response_payload = dict(execution.response_payload)
    if execution.fallback_reason and "_fallback_reason" not in response_payload:
        response_payload["_fallback_reason"] = execution.fallback_reason

    admin = get_supabase_admin()
    admin.table("mcp_trace_logs").insert(
        {
            "room_id": room_id,
            "mcp_server": execution.mcp_server,
            "tool_name": execution.tool_name,
            "request_payload": execution.request_payload,
            "response_payload": response_payload,
            "latency_ms": max(0, int(execution.latency_ms)),
            "is_cached_replay": execution.is_cached_replay,
        }
    ).execute()


async def record_mcp_trace(room_id: str, execution: McpToolExecution) -> None:
    """Persist one MCP tool invocation to public.mcp_trace_logs without failing caller flow."""
    if not room_id or not settings.is_supabase_configured:
        return

    try:
        await asyncio.to_thread(_insert_trace_sync, room_id, execution)
    except Exception as exc:
        logger.warning(
            "Unable to persist MCP trace | room_id=%s tool=%s error=%s",
            room_id,
            execution.tool_name,
            exc,
        )


def _fetch_traces_sync(room_id: str) -> list[dict[str, Any]]:
    admin = get_supabase_admin()
    res = (
        admin.table("mcp_trace_logs")
        .select("*")
        .eq("room_id", room_id)
        .order("created_at", desc=False)
        .execute()
    )
    rows = res.data or []
    return [row for row in rows if isinstance(row, dict)]


async def get_room_traces(room_id: str) -> dict[str, Any]:
    """Return ordered MCP trace steps and latency/source summary stats for a squad room."""
    if not room_id or not settings.is_supabase_configured:
        return {
            "room_id": room_id,
            "total_calls": 0,
            "total_latency_ms": 0,
            "live_calls_count": 0,
            "replay_calls_count": 0,
            "steps": [],
        }

    rows = await asyncio.to_thread(_fetch_traces_sync, room_id)
    steps: list[dict[str, Any]] = []
    total_latency_ms = 0
    live_calls_count = 0
    replay_calls_count = 0

    for idx, row in enumerate(rows, start=1):
        latency_raw = row.get("latency_ms")
        latency = int(latency_raw) if isinstance(latency_raw, (int, float)) else 0
        is_replay = bool(row.get("is_cached_replay", False))

        total_latency_ms += max(0, latency)
        if is_replay:
            replay_calls_count += 1
        else:
            live_calls_count += 1

        req_payload = row.get("request_payload")
        resp_payload = row.get("response_payload")

        steps.append(
            {
                "trace_id": str(row.get("id") or ""),
                "step_index": idx,
                "mcp_server": str(row.get("mcp_server") or "swiggy-dineout"),
                "tool_name": str(row.get("tool_name") or ""),
                "latency_ms": max(0, latency),
                "is_cached_replay": is_replay,
                "request_payload": req_payload if isinstance(req_payload, dict) else {},
                "response_payload": resp_payload if isinstance(resp_payload, dict) else {},
                "created_at": str(row.get("created_at") or ""),
            }
        )

    return {
        "room_id": room_id,
        "total_calls": len(steps),
        "total_latency_ms": total_latency_ms,
        "live_calls_count": live_calls_count,
        "replay_calls_count": replay_calls_count,
        "steps": steps,
    }
