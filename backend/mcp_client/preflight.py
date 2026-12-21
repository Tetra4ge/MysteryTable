"""Phase 0 Step 5: Swiggy MCP discovery pre-flight probe and snapshot capture utility.

Usage (from backend/):
    uv run python -m mcp_client.preflight --check-snapshots
    uv run python -m mcp_client.preflight
    uv run python -m mcp_client.preflight --capture --campus-id blr-koramangala --lat 12.9352 --lng 77.6245
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, AsyncIterator

from mcp import ClientSession, types
from mcp.client.sse import sse_client
from mcp.client.streamable_http import create_mcp_http_client, streamable_http_client

from core.config import BACKEND_DIR, settings

SNAPSHOTS_DIR = BACKEND_DIR / "data" / "mcp_snapshots"

EXPECTED_TOOLS: dict[str, tuple[str, ...]] = {
    "swiggy-dineout": (
        "search_restaurants_dineout",
        "get_available_slots",
    ),
    "swiggy-scenes": ("discover_events",),
}


def build_auth_headers(token: str) -> dict[str, str]:
    """Build Authorization Bearer headers when SWIGGY_MCP_AUTH_TOKEN is configured."""
    cleaned = token.strip()
    if cleaned.lower().startswith("bearer "):
        cleaned = cleaned[7:].strip()
    if not cleaned:
        return {}
    return {"Authorization": f"Bearer {cleaned}"}


@asynccontextmanager
async def open_mcp_session(
    url: str,
    transport: str = "streamable_http",
    auth_token: str = "",
    timeout_seconds: float = 15.0,
) -> AsyncIterator[ClientSession]:
    """Open an initialized mcp.ClientSession over streamable_http or sse."""
    cleaned_url = url.strip()
    if not cleaned_url:
        raise ValueError("MCP server URL is empty.")

    headers = build_auth_headers(auth_token)
    normalized_transport = transport.strip().lower()

    if normalized_transport == "sse":
        async with sse_client(
            cleaned_url,
            headers=headers or None,
            timeout=timeout_seconds,
        ) as (read_stream, write_stream):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
                yield session
        return

    if normalized_transport in ("streamable_http", "streamable-http", "http"):
        async with create_mcp_http_client(headers=headers or None) as http_client:
            async with streamable_http_client(
                cleaned_url,
                http_client=http_client,
            ) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    await session.initialize()
                    yield session
        return

    raise ValueError(
        f"Unsupported SWIGGY_MCP_TRANSPORT='{transport}'. Expected 'streamable_http' or 'sse'."
    )


def extract_tool_payload(result: types.CallToolResult | Any) -> Any:
    """Extract structured JSON (or fallback text) from an MCP CallToolResult."""
    structured = getattr(result, "structured_content", None)
    if structured is not None:
        return structured

    content_blocks = getattr(result, "content", None) or []
    texts: list[str] = []
    for block in content_blocks:
        text_val = getattr(block, "text", None)
        if isinstance(text_val, str) and text_val.strip():
            texts.append(text_val.strip())

    if not texts:
        return {}

    combined = "\n".join(texts)
    try:
        return json.loads(combined)
    except json.JSONDecodeError:
        if len(texts) == 1:
            return {"raw_text": texts[0]}
        parsed_items: list[Any] = []
        for item in texts:
            try:
                parsed_items.append(json.loads(item))
            except json.JSONDecodeError:
                parsed_items.append({"raw_text": item})
        return parsed_items


def _map_args_from_schema(
    tool: types.Tool,
    candidate_values: dict[str, Any],
) -> dict[str, Any]:
    """Match candidate argument names against a tool's discovered input_schema properties."""
    schema = tool.input_schema if isinstance(tool.input_schema, dict) else {}
    props = schema.get("properties")
    if not isinstance(props, dict) or not props:
        return {k: v for k, v in candidate_values.items() if v is not None}

    aliases: dict[str, list[str]] = {
        "lat": ["lat", "latitude"],
        "lng": ["lng", "lon", "long", "longitude"],
        "radius_km": ["radius_km", "radius", "radiusKm", "distance_km"],
        "restaurant_id": ["restaurant_id", "restaurantId", "venue_id", "id"],
        "date": ["date", "slot_date", "booking_date"],
        "party_size": ["party_size", "partySize", "guests", "pax", "guest_count"],
        "query": ["query", "search", "keyword", "city"],
    }

    mapped: dict[str, Any] = {}
    for canonical_key, value in candidate_values.items():
        if value is None:
            continue
        for schema_key in aliases.get(canonical_key, [canonical_key]):
            if schema_key in props and schema_key not in mapped:
                mapped[schema_key] = value
                break
    return mapped


async def probe_mcp_server(
    server_name: str,
    url: str,
    transport: str,
    auth_token: str,
    timeout_seconds: float = 15.0,
) -> dict[str, Any]:
    """Connect to an MCP server, discover tools, and report missing expected tools."""
    expected = EXPECTED_TOOLS.get(server_name, ())
    try:
        async with asyncio.timeout(timeout_seconds):
            async with open_mcp_session(
                url=url,
                transport=transport,
                auth_token=auth_token,
                timeout_seconds=timeout_seconds,
            ) as session:
                listed = await session.list_tools()
                tools = listed.tools or []
                discovered_names = [t.name for t in tools]
                missing = [name for name in expected if name not in discovered_names]
                return {
                    "server": server_name,
                    "url": url,
                    "status": "connected" if not missing else "missing_expected_tools",
                    "tool_count": len(tools),
                    "tools": [
                        {
                            "name": t.name,
                            "description": t.description or "",
                            "input_schema": t.input_schema,
                        }
                        for t in tools
                    ],
                    "missing_expected_tools": missing,
                }
    except Exception as exc:
        return {
            "server": server_name,
            "url": url,
            "status": "error",
            "error": f"{type(exc).__name__}: {exc}",
            "missing_expected_tools": list(expected),
            "tools": [],
        }


def _extract_restaurant_ids(search_payload: Any, limit: int = 5) -> list[str]:
    """Pull restaurant IDs defensively from diverse MCP search payload shapes."""
    items: list[Any] = []
    if isinstance(search_payload, list):
        items = search_payload
    elif isinstance(search_payload, dict):
        for key in ("restaurants", "data", "results", "venues", "items"):
            val = search_payload.get(key)
            if isinstance(val, list):
                items = val
                break

    ids: list[str] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        for id_key in ("restaurant_id", "venue_id", "id", "res_id"):
            val = item.get(id_key)
            if val is not None and str(val).strip():
                ids.append(str(val).strip())
                break
        if len(ids) >= limit:
            break
    return ids


async def capture_campus_snapshots(
    campus_id: str,
    lat: float,
    lng: float,
    radius_km: float = 5.0,
    party_size: int = 4,
    queries: tuple[str, ...] = ("cafe",),
    search_limit: int = 10,
    enrich_limit: int = 5,
) -> dict[str, Path]:
    """Invoke live Swiggy Dineout & Scenes MCP tools and save snapshot JSON files."""
    SNAPSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    target_date = (datetime.now().astimezone() + timedelta(days=1)).strftime("%Y-%m-%d")
    saved_paths: dict[str, Path] = {}

    # 1. Capture Swiggy Dineout snapshot
    async with asyncio.timeout(120.0):
        async with open_mcp_session(
            url=settings.SWIGGY_DINEOUT_MCP_URL,
            transport=settings.SWIGGY_MCP_TRANSPORT,
            auth_token=settings.SWIGGY_MCP_AUTH_TOKEN,
        ) as dineout_session:
            tool_map = {t.name: t for t in (await dineout_session.list_tools()).tools}

            search_tool = tool_map.get("search_restaurants_dineout")
            if search_tool is None:
                raise RuntimeError("Tool 'search_restaurants_dineout' not found on Dineout MCP.")

            merged_restaurants: list[dict[str, Any]] = []
            seen_ids: set[str] = set()
            last_search_payload: dict[str, Any] = {}
            props = (
                (getattr(search_tool, "input_schema", None) or {}).get("properties")
                or (getattr(search_tool, "inputSchema", None) or {}).get("properties")
                or {}
            )

            for query in queries:
                search_args = _map_args_from_schema(
                    search_tool,
                    {"lat": lat, "lng": lng, "radius_km": radius_km, "query": query},
                )
                if "limit" in props:
                    search_args["limit"] = min(30, max(1, search_limit))
                search_res = await dineout_session.call_tool("search_restaurants_dineout", search_args)
                await asyncio.sleep(0.35)
                raw_payload = extract_tool_payload(search_res)
                if isinstance(raw_payload, dict):
                    last_search_payload = raw_payload
                    items = raw_payload.get("restaurants") or []
                elif isinstance(raw_payload, list):
                    items = raw_payload
                else:
                    items = []
                for item in items:
                    if not isinstance(item, dict):
                        continue
                    vid = str(item.get("venue_id") or item.get("restaurant_id") or item.get("id") or "")
                    if vid and vid in seen_ids:
                        continue
                    if vid:
                        seen_ids.add(vid)
                    merged_restaurants.append(item)

            if len(queries) > 1 or isinstance(last_search_payload, dict):
                search_payload: Any = dict(last_search_payload) if isinstance(last_search_payload, dict) else {}
                search_payload["restaurants"] = merged_restaurants
                search_payload["queries_used"] = list(queries)
            else:
                search_payload = last_search_payload

            venue_ids = _extract_restaurant_ids(search_payload, limit=enrich_limit)

            slots_by_venue: dict[str, Any] = {}
            details_by_venue: dict[str, Any] = {}

            slots_tool = tool_map.get("get_available_slots")
            details_tool = tool_map.get("get_restaurant_details")

            for vid in venue_ids:
                if slots_tool is not None:
                    slot_args = _map_args_from_schema(
                        slots_tool,
                        {
                            "restaurant_id": vid,
                            "lat": lat,
                            "lng": lng,
                            "date": target_date,
                            "party_size": party_size,
                        },
                    )
                    try:
                        slots_by_venue[vid] = extract_tool_payload(
                            await dineout_session.call_tool("get_available_slots", slot_args)
                        )
                    except Exception:
                        slots_by_venue[vid] = {"slots": []}
                    await asyncio.sleep(0.35)
                if details_tool is not None:
                    detail_args = _map_args_from_schema(
                        details_tool,
                        {"restaurant_id": vid, "lat": lat, "lng": lng},
                    )
                    try:
                        details_by_venue[vid] = extract_tool_payload(
                            await dineout_session.call_tool("get_restaurant_details", detail_args)
                        )
                    except Exception:
                        details_by_venue[vid] = {"offers": []}
                    await asyncio.sleep(0.35)

            dineout_path = SNAPSHOTS_DIR / f"dineout_{campus_id.replace('-', '_')}.json"
            dineout_path.write_text(
                json.dumps(
                    {
                        "source": "live_mcp_capture",
                        "campus_id": campus_id,
                        "captured_at": datetime.now().astimezone().isoformat(timespec="seconds"),
                        "coordinates": {"lat": lat, "lng": lng, "radius_km": radius_km},
                        "search_restaurants_dineout": search_payload,
                        "slots_by_venue": slots_by_venue,
                        "details_by_venue": details_by_venue,
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
            saved_paths["swiggy-dineout"] = dineout_path

    # 2. Capture Swiggy Scenes snapshot
    async with asyncio.timeout(20.0):
        async with open_mcp_session(
            url=settings.SWIGGY_SCENES_MCP_URL,
            transport=settings.SWIGGY_MCP_TRANSPORT,
            auth_token=settings.SWIGGY_MCP_AUTH_TOKEN,
        ) as scenes_session:
            scenes_tools = {t.name: t for t in (await scenes_session.list_tools()).tools}
            events_tool = scenes_tools.get("discover_events")
            if events_tool is None:
                raise RuntimeError("Tool 'discover_events' not found on Scenes MCP.")

            events_args = _map_args_from_schema(
                events_tool,
                {"lat": lat, "lng": lng, "radius_km": radius_km, "date": target_date},
            )
            events_payload = extract_tool_payload(
                await scenes_session.call_tool("discover_events", events_args)
            )

            scenes_path = SNAPSHOTS_DIR / f"scenes_{campus_id.replace('-', '_')}.json"
            scenes_path.write_text(
                json.dumps(
                    {
                        "source": "live_mcp_capture",
                        "campus_id": campus_id,
                        "captured_at": datetime.now().astimezone().isoformat(timespec="seconds"),
                        "coordinates": {"lat": lat, "lng": lng, "radius_km": radius_km},
                        "discover_events": events_payload,
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
            saved_paths["swiggy-scenes"] = scenes_path

    return saved_paths


def validate_snapshots() -> dict[str, Any]:
    """Verify local fallback JSON snapshots exist and parse cleanly."""
    if not SNAPSHOTS_DIR.exists():
        return {"status": "missing_dir", "files": []}

    json_files = sorted(SNAPSHOTS_DIR.glob("*.json"))
    summaries: list[dict[str, Any]] = []
    for path in json_files:
        data = json.loads(path.read_text(encoding="utf-8"))
        summaries.append(
            {
                "file": path.name,
                "source": data.get("source", "unknown"),
                "campus_id": data.get("campus_id", "unknown"),
            }
        )

    return {
        "status": "ok" if summaries else "empty",
        "count": len(summaries),
        "files": summaries,
    }


async def _async_main(args: argparse.Namespace) -> int:
    if args.check_snapshots:
        result = validate_snapshots()
        print(json.dumps(result, indent=2))
        return 0 if result["status"] == "ok" else 1

    if not settings.SWIGGY_MCP_AUTH_TOKEN.strip():
        print(
            "Warning: SWIGGY_MCP_AUTH_TOKEN is empty in backend/.env. "
            "Swiggy OAuth servers will likely reject unauthenticated requests.",
            file=sys.stderr,
        )

    if args.capture:
        query_list = tuple(q.strip() for q in args.queries.split(",") if q.strip()) or ("cafe",)
        try:
            saved = await capture_campus_snapshots(
                campus_id=args.campus_id,
                lat=args.lat,
                lng=args.lng,
                radius_km=args.radius_km,
                party_size=args.party_size,
                queries=query_list,
                search_limit=args.search_limit,
                enrich_limit=args.enrich_limit,
            )
            print(
                json.dumps(
                    {"captured_snapshots": {k: str(v) for k, v in saved.items()}},
                    indent=2,
                )
            )
            return 0
        except Exception as exc:
            print(
                json.dumps(
                    {
                        "status": "error",
                        "detail": f"{type(exc).__name__}: {exc}",
                        "hint": (
                            "Swiggy MCP may be temporarily rate-limiting (HTTP 429) or "
                            "SWIGGY_MCP_AUTH_TOKEN may need refresh via npx @modelcontextprotocol/inspector."
                        ),
                    },
                    indent=2,
                ),
                file=sys.stderr,
            )
            return 1

    dineout_report = await probe_mcp_server(
        server_name="swiggy-dineout",
        url=settings.SWIGGY_DINEOUT_MCP_URL,
        transport=settings.SWIGGY_MCP_TRANSPORT,
        auth_token=settings.SWIGGY_MCP_AUTH_TOKEN,
    )
    scenes_report = await probe_mcp_server(
        server_name="swiggy-scenes",
        url=settings.SWIGGY_SCENES_MCP_URL,
        transport=settings.SWIGGY_MCP_TRANSPORT,
        auth_token=settings.SWIGGY_MCP_AUTH_TOKEN,
    )

    print(json.dumps({"dineout": dineout_report, "scenes": scenes_report}, indent=2))

    if dineout_report["status"] != "connected" or scenes_report["status"] != "connected":
        return 1

    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Swiggy MCP Step 5 pre-flight probe")
    parser.add_argument(
        "--check-snapshots",
        action="store_true",
        help="Validate local fallback snapshots without making network calls",
    )
    parser.add_argument(
        "--capture",
        action="store_true",
        help="Call live MCP tools and overwrite campus snapshot JSON files",
    )
    parser.add_argument("--campus-id", default="blr-koramangala")
    parser.add_argument("--lat", type=float, default=12.9352)
    parser.add_argument("--lng", type=float, default=77.6245)
    parser.add_argument("--radius-km", type=float, default=5.0)
    parser.add_argument("--party-size", type=int, default=4)
    parser.add_argument("--queries", default="cafe")
    parser.add_argument("--search-limit", type=int, default=10)
    parser.add_argument("--enrich-limit", type=int, default=5)
    args = parser.parse_args()
    raise SystemExit(asyncio.run(_async_main(args)))


if __name__ == "__main__":
    main()
