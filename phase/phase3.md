# Phase 3: Swiggy Dineout & Scenes MCP Connectors (Python MCP SDK)

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Official `mcp` Python SDK session manager (`swiggy_connector.py`), typed wrappers for Swiggy Dineout MCP (`search_restaurants_dineout`, `get_available_slots`, `get_restaurant_offers`) and Swiggy Scenes MCP (`discover_events`), parallel async execution, `trace_logger.py` instrumentation, snapshot record-and-replay fallback, and `pytest` connector verification  
**Prerequisites:** Phase 2 completed (realtime squad lobby & voting operational, MCP pre-flight URLs/tokens checked)  
**Aligned Structure:** `backend/mcp_client/` (`swiggy_connector.py`, `dineout_tools.py`, `scenes_tools.py`) + `backend/services/trace_logger.py` + `backend/models/schemas.py` + `backend/main.py`

---

## Table of Contents

1. [Phase 3 Objectives & Design Principles](#1-phase-3-objectives--design-principles)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [MCP Transport & Execution Flow](#3-mcp-transport--execution-flow)
4. [Step 1: Normalized MCP DTOs (`backend/models/schemas.py`)](#4-step-1-normalized-mcp-dtos-backendmodelsschemaspy)
5. [Step 2: Swiggy MCP Session Manager (`backend/mcp_client/swiggy_connector.py`)](#5-step-2-swiggy-mcp-session-manager-backendmcp_clientswiggy_connectorpy)
6. [Step 3: Swiggy Dineout MCP Wrappers (`backend/mcp_client/dineout_tools.py`)](#6-step-3-swiggy-dineout-mcp-wrappers-backendmcp_clientdineout_toolspy)
7. [Step 4: Swiggy Scenes MCP Wrapper (`backend/mcp_client/scenes_tools.py`)](#7-step-4-swiggy-scenes-mcp-wrapper-backendmcp_clientscenes_toolspy)
8. [Step 5: MCP Trace Logger Foundation (`backend/services/trace_logger.py`)](#8-step-5-mcp-trace-logger-foundation-backendservicestrace_loggerpy)
9. [Step 6: FastAPI Lifespan Wiring & Snapshot Fallback (`backend/main.py`)](#9-step-6-fastapi-lifespan-wiring--snapshot-fallback-backendmainpy)
10. [Step 7: Connector Verification Suite (`backend/tests/test_mcp_connectors.py`)](#10-step-7-connector-verification-suite-backendteststest_mcp_connectorspy)
11. [Phase 3 Verification Checklist & Exit Gate](#11-phase-3-verification-checklist--exit-gate)

---

## 1. Phase 3 Objectives & Design Principles

Phase 3 replaces static mock restaurant lists with a **production-shaped Model Context Protocol (MCP) integration layer** built on the official `mcp` Python SDK:

1. **Transport-Agnostic Session Management:** `swiggy_connector.py` abstracts whether Swiggy Dineout & Scenes MCP servers are reached over **Streamable HTTP**, **SSE**, or **stdio** (local MCP proxy), injecting auth headers cleanly from `core/config.py`.
2. **Typed Normalization:** Raw MCP tool responses (`TextContent` / JSON blocks) vary in nesting. `dineout_tools.py` and `scenes_tools.py` parse and normalize them into clean Pydantic v2 models (`DineoutRestaurant`, `DineoutSlot`, `DineoutOffer`, `ScenesEvent`) so Phase 4's AI Yield Matcher operates on predictable data.
3. **Parallel Fan-Out & Strict Latency Budgets:** Fetching slots and offers across 5–10 candidate restaurants sequentially would take 8–15 seconds. Phase 3 uses `asyncio.gather(..., return_exceptions=True)` with an **8.0s per-call timeout** to keep total discovery under 3–4 seconds.
4. **Transparent Record-and-Replay Fallback:** If an upstream Swiggy MCP server rate-limits, expires auth, or times out during live judging, the connector seamlessly loads real captured snapshots from `backend/data/mcp_snapshots/` and flags `is_cached_replay = True` in `mcp_trace_logs` so trace auditing remains 100% honest.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `backend/models/schemas.py` | Update | Add normalized DTOs: `DineoutRestaurant`, `DineoutSlot`, `DineoutOffer`, `ScenesEvent`, `McpToolExecution` |
| `backend/mcp_client/__init__.py` | Create | Package exports for connector & tool wrappers |
| `backend/mcp_client/swiggy_connector.py` | Create | `SwiggyMcpConnector` managing `mcp.ClientSession`, transport selection, timeouts, and replay fallback |
| `backend/mcp_client/dineout_tools.py` | Create | Wrappers for `search_restaurants_dineout`, `get_available_slots`, `get_restaurant_offers` |
| `backend/mcp_client/scenes_tools.py` | Create | Wrapper for `discover_events` |
| `backend/services/trace_logger.py` | Create | Records MCP tool name, server, latency (`ms`), request/response JSON, and replay flag into `mcp_trace_logs` |
| `backend/data/mcp_snapshots/` | Create | Captured real Swiggy MCP JSON snapshots per campus (`dineout_blr_koramangala.json`, `scenes_blr_koramangala.json`) |
| `backend/main.py` | Update | Initialize & clean up `SwiggyMcpConnector` in FastAPI `lifespan`; expose MCP summary in `/health` |
| `backend/tests/test_mcp_connectors.py` | Create | Pytest suite verifying tool normalization, timeout fallback, parallel execution, and trace logging |

---

## 3. MCP Transport & Execution Flow

```mermaid
flowchart TB
    Caller["Phase 4 Yield Matcher / Phase 6 Reveal Guard"] -->|"Call typed wrapper"| DT["dineout_tools.py / scenes_tools.py"]
    DT -->|"call_tool(server, tool_name, args)"| Conn["SwiggyMcpConnector (swiggy_connector.py)"]

    Conn -->|"transport = streamable_http / sse / stdio"| SDK["Official mcp.ClientSession"]
    SDK <-->|"JSON-RPC over MCP"| Swiggy["Swiggy Dineout MCP & Scenes MCP"]

    Conn -.->|"Timeout > 8s or McpError\n(if ENABLE_MCP_REPLAY_FALLBACK=true)"| Snap["backend/data/mcp_snapshots/*.json"]

    Conn -->|"Emit McpToolExecution\n(latency_ms, raw_json, is_cached_replay)"| Logger["trace_logger.py"]
    Logger -->|"Insert row"| DB[("Supabase: mcp_trace_logs")]
    Conn -->|"Normalized Pydantic DTOs"| Caller
```

---

## 4. Step 1: Normalized MCP DTOs (`backend/models/schemas.py`)

Append the Phase 3 MCP domain schemas to `backend/models/schemas.py`:

```python
from typing import Any, Literal


class DineoutRestaurant(BaseModel):
    venue_id: str
    name: str
    rating: float = Field(ge=0.0, le=5.0)
    distance_km: float = Field(ge=0.0)
    commute_minutes: int | None = None
    address: str
    locality: str
    lat: float
    lng: float
    cuisines: list[str] = []
    vibe_tags: list[str] = []
    avg_cost_for_two_inr: int | None = None


class DineoutSlot(BaseModel):
    venue_id: str
    slot_time_iso: str
    display_time: str
    available_seats: int | None = None
    is_off_peak: bool = True


class DineoutOffer(BaseModel):
    venue_id: str
    offer_id: str
    title: str
    discount_pct: int | None = None
    min_bill_inr: int | None = None
    terms: str | None = None


class ScenesEvent(BaseModel):
    event_id: str
    title: str
    category: str                  # e.g. "Open Mic", "Live Gig", "Screening"
    venue_name: str
    address: str
    lat: float
    lng: float
    distance_from_cafe_km: float | None = None
    start_time_display: str
    price_inr: int | None = None
    booking_url: str | None = None


class McpToolExecution(BaseModel):
    mcp_server: Literal["swiggy-dineout", "swiggy-scenes"]
    tool_name: str
    request_payload: dict[str, Any]
    response_payload: dict[str, Any]
    latency_ms: int
    is_cached_replay: bool = False
```

---

## 5. Step 2: Swiggy MCP Session Manager (`backend/mcp_client/swiggy_connector.py`)

Implement `SwiggyMcpConnector` as the single gateway for all Swiggy MCP communication:

### 5.1 Core Capabilities
1. **Dynamic Transport Selection (`settings.SWIGGY_MCP_TRANSPORT`):**
   - `streamable_http`: Uses `mcp.client.streamable_http.streamablehttp_client(url, headers=auth_headers)`.
   - `sse`: Uses `mcp.client.sse.sse_client(url, headers=auth_headers)`.
   - `stdio`: Uses `mcp.client.stdio.stdio_client(StdioServerParameters(...))` for local MCP bridge scripts if needed.
2. **Tool Discovery & Caching:**
   - `async def list_server_tools(server: Literal["swiggy-dineout", "swiggy-scenes"]) -> list[str]`
   - Verifies expected tool names exist during startup diagnostics without crashing the server if offline fallback is enabled.
3. **Resilient `call_tool` Executor:**
   ```python
   async def call_tool(
       self,
       server: Literal["swiggy-dineout", "swiggy-scenes"],
       tool_name: str,
       arguments: dict[str, Any],
       room_id: str | None = None,
       campus_id: str = "blr-koramangala",
   ) -> tuple[dict[str, Any], McpToolExecution]:
   ```
   - Starts `time.perf_counter()`.
   - Wraps `session.call_tool(tool_name, arguments=arguments)` in `asyncio.wait_for(..., timeout=8.0)`.
   - Extracts JSON from `result.content` (`TextContent.text` parsed with `json.loads`, falling back to structured text wrapper if non-JSON).
   - **On failure/timeout:** If `settings.ENABLE_MCP_REPLAY_FALLBACK` is `True`, loads matching mock/captured payload from `backend/data/mcp_snapshots/`, sets `is_cached_replay = True`, and includes `fallback_reason` in trace metadata.
   - **Trace Persistence:** When `room_id` is provided, invokes `trace_logger.record_mcp_trace(room_id, execution)` asynchronously so every MCP call in Phases 4 & 6 is captured automatically.

---

## 6. Step 3: Swiggy Dineout MCP Wrappers (`backend/mcp_client/dineout_tools.py`)

Implement three clean async functions using `SwiggyMcpConnector`:

1. **`search_restaurants_dineout(...) -> list[DineoutRestaurant]`**
   - Arguments: `lat: float`, `lng: float`, `radius_km: float = 5.0`, `query: str | None = None`, `room_id: str | None = None`.
   - Calls MCP tool `search_restaurants_dineout`.
   - Filters/normalizes results, computing Haversine `distance_km` from `(lat, lng)` if not returned directly by the tool, and estimating `commute_minutes` (`round(distance_km * 4.5 + 3)` urban campus average).
2. **`get_available_slots(...) -> list[DineoutSlot]`**
   - Arguments: `venue_id: str`, `date_str: str`, `window_start: str = "14:30"`, `window_end: str = "18:30"`, `party_size: int = 4`, `room_id: str | None = None`.
   - Calls MCP tool `get_available_slots` and filters returned slots to the weekday afternoon yield window (`14:30`–`18:30`).
3. **`get_restaurant_offers(...) -> list[DineoutOffer]`**
   - Arguments: `venue_id: str`, `room_id: str | None = None`.
   - Calls MCP tool `get_restaurant_offers` and extracts active percentage/flat discounts for yield-margin calculation.
4. **Parallel Batch Helper (`fetch_candidates_slots_and_offers`):**
   - Given `top_venues: list[DineoutRestaurant]` (e.g., top 6 rated venues <= 5 km), launches all `get_available_slots` + `get_restaurant_offers` calls concurrently via `asyncio.gather(..., return_exceptions=True)` so Phase 4 gets complete slot + offer matrices in one round-trip window.

---

## 7. Step 4: Swiggy Scenes MCP Wrapper (`backend/mcp_client/scenes_tools.py`)

Implement the evening cross-sell connector:

- **`discover_nearby_events(...) -> list[ScenesEvent]`**
  - Arguments: `lat: float`, `lng: float`, `date_str: str`, `after_time: str = "18:00"`, `radius_km: float = 4.0`, `room_id: str | None = None`.
  - Calls MCP tool `discover_events` on `swiggy-scenes`.
  - Normalizes each event, computes `distance_from_cafe_km` from the revealed restaurant coordinates `(lat, lng)`, and sorts by proximity + start time (`18:00–22:30`) so the T-45 reveal attaches the closest evening open-mic, screening, or gig.

---

## 8. Step 5: MCP Trace Logger Foundation (`backend/services/trace_logger.py`)

Create `trace_logger.py` so every MCP tool call is structured for Phase 8's **Under the Hood: Live Swiggy MCP Agent** drawer:

- **`async def record_mcp_trace(room_id: str, execution: McpToolExecution) -> None`**:
  - Inserts into `public.mcp_trace_logs` via `supabase_admin` (`room_id`, `mcp_server`, `tool_name`, `request_payload`, `response_payload`, `latency_ms`, `is_cached_replay`).
  - Wraps DB write in `try/except` with structured logging so a transient trace-log failure never crashes a user's booking or reveal.
- **`async def get_room_traces(room_id: str) -> list[dict]`** (consumed in Phase 8 by `routers/traces.py`):
  - Queries `mcp_trace_logs` ordered by `created_at ASC` and computes summary stats (`total_calls`, `total_latency_ms`, `live_calls_count`, `replay_calls_count`).

---

## 9. Step 6: FastAPI Lifespan Wiring & Snapshot Fallback (`backend/main.py`)

1. **Lifespan Hook (`backend/main.py`):**
   - Instantiate `app.state.swiggy_mcp = SwiggyMcpConnector(settings)` on startup and verify/log transport configuration.
   - Cleanly close any persistent HTTP/MCP clients on shutdown.
2. **Update `backend/data/mcp_snapshots/`:**
   - Store realistic, schema-accurate snapshots captured from real Swiggy Dineout & Scenes MCP calls around target campus hubs (`blr-koramangala`, `blr-hsr`, `del-north-campus`) so both offline unit tests and demo resilience work seamlessly.
   - **Important:** Ensure snapshot files are strictly backend-only and never imported by `dashboard/`.

---

## 10. Step 7: Connector Verification Suite (`backend/tests/test_mcp_connectors.py`)

Write comprehensive `pytest` tests verifying Phase 3 without requiring the frontend:

1. **Test 1 — Dineout Search Normalization:**
   - Mock/replay `search_restaurants_dineout` raw MCP response -> assert `DineoutRestaurant` list parses cleanly with `distance_km`, `rating`, `lat`, `lng`, and `commute_minutes`.
2. **Test 2 — Parallel Slots & Offers Fan-Out:**
   - Run `fetch_candidates_slots_and_offers` across 5 venues -> assert concurrent execution completes cleanly and partial exception in 1 venue does not fail the other 4.
3. **Test 3 — Timeout & Snapshot Replay Fallback:**
   - Simulate `asyncio.TimeoutError` on `session.call_tool` with `ENABLE_MCP_REPLAY_FALLBACK=True` -> assert connector returns valid DTOs and sets `execution.is_cached_replay is True`.
4. **Test 4 — Scenes Event Distance Sorting:**
   - Run `discover_nearby_events` around revealed cafe coordinates -> assert returned `ScenesEvent` list is sorted ascending by `distance_from_cafe_km`.
5. **Test 5 — Trace Logger Persistence:**
   - Assert `record_mcp_trace` writes `mcp_server`, `tool_name`, `latency_ms`, and JSON payloads cleanly (mocking `supabase_admin` in unit tests).

---

## 11. Phase 3 Verification Checklist & Exit Gate

### 11.1 Verification Commands
1. Run backend connector unit & integration tests:
   ```bash
   cd backend
   source .venv/bin/activate
   pytest tests/test_mcp_connectors.py -v
   ```
2. Optional live MCP probe (when Swiggy MCP server URL & token are configured in `backend/.env`):
   ```bash
   python -c "import asyncio; from mcp_client.swiggy_connector import SwiggyMcpConnector; ..."
   ```
3. Verify FastAPI still boots and `/health` reports MCP configuration cleanly:
   ```bash
   curl -s http://localhost:8000/health
   ```
4. Confirm existing Playwright tests (`phase0`, `phase1`, `phase2`) remain green.

### 11.2 Phase 3 Exit Criteria (Must Pass Before Phase 4)
- [ ] `SwiggyMcpConnector` connects cleanly to configured Swiggy Dineout & Scenes MCP transport using the `mcp` Python SDK.
- [ ] `dineout_tools.py` normalizes `search_restaurants_dineout`, `get_available_slots`, and `get_restaurant_offers` into Pydantic models with parallel execution.
- [ ] `scenes_tools.py` normalizes `discover_events` with cafe-relative distance calculation.
- [ ] `trace_logger.py` records latency, payloads, and `is_cached_replay` status accurately.
- [ ] Snapshot replay fallback activates automatically on MCP timeout/error when enabled.
- [ ] `pytest tests/test_mcp_connectors.py` passes 100%.
