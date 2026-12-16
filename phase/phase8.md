# Phase 8: Live Swiggy MCP Agent Trace Drawer & Judge Inspector

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** `GET /api/mcp-trace/{room_code}` endpoint (`routers/traces.py`), redaction/diff enrichment (`trace_logger.py`), split-screen `"Under the Hood: Live Swiggy MCP Agent"` panel (`McpTraceDrawer.tsx`, `ToolCallStepCard.tsx`), Realtime trace updates, and Phase 8 Playwright suite (`phase8_trace_drawer.spec.ts`)  
**Prerequisites:** Phase 7 completed (`BlurredRadiusMap`, `QrRedemptionPass`, `ScenesCrossSellCard`, and `phase6_7_reveal_flow.spec.ts` passing)  
**Aligned Structure:** `backend/routers/traces.py` + `backend/services/trace_logger.py` + `dashboard/components/inspector/` (`McpTraceDrawer.tsx`, `ToolCallStepCard.tsx`) + `e2e/tests/phase8_trace_drawer.spec.ts`

---

## Table of Contents

1. [Phase 8 Objectives & Demo Presentation Role](#1-phase-8-objectives--demo-presentation-role)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Live Trace & Split-Screen Architecture](#3-live-trace--split-screen-architecture)
4. [Step 1: Trace Summary & Redaction Diff Schemas (`backend/models/schemas.py`)](#4-step-1-trace-summary--redaction-diff-schemas-backendmodelsschemaspy)
5. [Step 2: Trace Diff Enrichment & `/mcp-trace` Router (`backend/`)](#5-step-2-trace-diff-enrichment--mcp-trace-router-backend)
6. [Step 3: Judge Inspector UI (`dashboard/components/inspector/`)](#6-step-3-judge-inspector-ui-dashboardcomponentsinspector)
7. [Step 4: Split-Screen Layout & Realtime Trace Updates (`dashboard/`)](#7-step-4-split-screen-layout--realtime-trace-updates-dashboard)
8. [Step 5: Phase 8 Playwright E2E Suite (`e2e/tests/phase8_trace_drawer.spec.ts`)](#8-step-5-phase-8-playwright-e2e-suite-e2etestsphase8_trace_drawerspects)
9. [Phase 8 Verification Checklist & Exit Gate](#9-phase-8-verification-checklist--exit-gate)

---

## 1. Phase 8 Objectives & Demo Presentation Role

To prove technical depth immediately during the **2-minute prototype walkthrough**, judges need to see that recommendations and slot locks are driven by real **Swiggy Dineout & Scenes MCP** tool calls rather than static mock data:

1. **Full Tool Pipeline Visibility:** Displays the exact ordered sequence of live tool calls (`search_restaurants_dineout -> get_available_slots -> get_restaurant_offers -> discover_events`), execution latency (`ms`), and structured JSON payloads.
2. **Zero-Spoiler Redaction Diff for Judges:** Visually compares raw Dineout MCP fields (`name`, `address`, `exact_lat/lng`) against the sealed `mystery_token` + sanitized clues sent to students—proving both live MCP authenticity and anti-spoiler enforcement.
3. **1080p Split-Screen Demo Ergonomics:** On desktop viewports (`lg:`), toggling the drawer transitions `/squad/[roomCode]` from centered mobile preview to a clean **side-by-side split view** (mobile-sized Squad UI on the left, Live Swiggy MCP Agent Trace on the right), ideal for OBS/Loom video capture.
4. **Production Security Gate:** The `/api/mcp-trace/{room_code}` endpoint is strictly gated behind `ENABLE_DEMO_CONTROLS=true` so real students in production cannot inspect raw MCP responses to spoil their venue prior to T-45.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `backend/models/schemas.py` | Update | Add `McpTraceStepOut`, `RedactionDiffSummary`, `McpTraceResponse` |
| `backend/services/trace_logger.py` | Update | Add `get_room_trace_bundle(room_id)` computing summary metrics & pre/post-masking JSON diff |
| `backend/routers/traces.py` | Create | `GET /api/mcp-trace/{room_code}` protected by `require_verified_student` + `ENABLE_DEMO_CONTROLS` |
| `backend/main.py` | Update | Mount `traces.router` under `/api` |
| `dashboard/types/squad.ts` | Update | Add `McpTraceStep`, `RedactionDiffSummary`, `McpTraceBundle` |
| `dashboard/lib/apiClient.ts` | Update | Add `fetchMcpTrace(roomCode)` |
| `dashboard/hooks/useSquadRealtime.ts` | Update | Listen to `MCP_TRACE_APPENDED` and `MATCH_READY` / `PASS_REVEALED` to refresh trace drawer live |
| `dashboard/components/inspector/ToolCallStepCard.tsx` | Create | Collapsible step card showing server badge, tool name, latency ms, live/replay tag, and request/response JSON |
| `dashboard/components/inspector/McpTraceDrawer.tsx` | Create | Slide-over / split-screen drawer with pipeline summary, step cards, and redaction diff tab |
| `dashboard/app/squad/[roomCode]/page.tsx` | Update | Add `"Under the Hood: Live Swiggy MCP Agent"` toggle button and responsive desktop split-screen container |
| `e2e/tests/phase8_trace_drawer.spec.ts` | Create | E2E test verifying live trace updates from Dineout match through T-45 Scenes `discover_events` |

---

## 3. Live Trace & Split-Screen Architecture

```mermaid
flowchart LR
    subgraph DesktopDemo["Split-Screen View (/squad/[roomCode])"]
        Left["Left Pane (Mobile Width 420px)\nSquadLobby / Countdown / RevealCardFlip"]
        Right["Right Pane (McpTraceDrawer)\n1. search_restaurants_dineout\n2. get_available_slots\n3. get_restaurant_offers\n4. discover_events (at T-45)\n+ Redaction Diff View"]
    end

    API["FastAPI: GET /api/mcp-trace/{room_code}\n(Gated by ENABLE_DEMO_CONTROLS)"] -->|"Ordered Trace Steps + Redaction Diff"| Right
    RT["Supabase Realtime:\nMCP_TRACE_APPENDED / PASS_REVEALED"] -->|"Auto-refresh"| Right
```

---

## 4. Step 1: Trace Summary & Redaction Diff Schemas (`backend/models/schemas.py`)

Append Phase 8 trace schemas to `backend/models/schemas.py`:

```python
class McpTraceStepOut(BaseModel):
    trace_id: str
    step_index: int
    mcp_server: Literal["swiggy-dineout", "swiggy-scenes"]
    tool_name: str
    latency_ms: int
    is_cached_replay: bool
    request_payload: dict[str, Any]
    response_payload: dict[str, Any]
    created_at: str


class RedactionDiffSummary(BaseModel):
    mystery_token: str | None = None
    is_revealed: bool = False
    sealed_fields: list[str]         # ["venue_name", "address", "exact_lat", "exact_lng"]
    exposed_student_clues: list[str]
    blurred_radius_meters: int | None = None


class McpTraceResponse(BaseModel):
    room_code: str
    total_calls: int
    total_latency_ms: int
    live_calls_count: int
    replay_calls_count: int
    steps: list[McpTraceStepOut]
    redaction_diff: RedactionDiffSummary | None = None
```

---

## 5. Step 2: Trace Diff Enrichment & `/mcp-trace` Router (`backend/`)

### 5.1 `backend/services/trace_logger.py`
Enhance `trace_logger.py` with `build_room_trace_response(room, mystery_match, supabase_admin) -> McpTraceResponse`:
1. Query `mcp_trace_logs` where `room_id = room.id` ordered by `created_at ASC`.
2. Enumerate steps (`1..N`), summing `total_latency_ms`, `live_calls_count`, and `replay_calls_count`.
3. If `mystery_match` exists, build `RedactionDiffSummary`:
   - `sealed_fields = ["venue_id", "name", "address", "exact_lat", "exact_lng", "offer_id"]`
   - `exposed_student_clues = mystery_match["public_clues"]`
   - `blurred_radius_meters = mystery_match["blurred_zone"]["radius_meters"]`

### 5.2 `backend/routers/traces.py`
Create `backend/routers/traces.py` and mount in `backend/main.py`:

- **Endpoint:** `GET /api/mcp-trace/{room_code}`
- **Guards:**
  1. Check `settings.ENABLE_DEMO_CONTROLS` (or `ENABLE_DEMO_STUDENT_BYPASS`); if disabled in strict production mode, return `403 TRACE_INSPECTOR_DISABLED`.
  2. Require `Depends(require_verified_student)` and verify membership in `room_code`.
- **Response:** Returns `McpTraceResponse` (`200 OK`).

---

## 6. Step 3: Judge Inspector UI (`dashboard/components/inspector/`)

### 6.1 `dashboard/components/inspector/ToolCallStepCard.tsx`
Props: `step: McpTraceStep`.
Renders an interactive step card (`data-testid="mcp-trace-step"`):
- **Header Row:**
  - Step badge (`#1`, `#2`, ...)
  - Server pill: `Swiggy Dineout MCP` (Swiggy orange `#FC8019`) or `Swiggy Scenes MCP` (violet `#7C3AED`)
  - Tool name in monospace (`search_restaurants_dineout`, `get_available_slots`, `get_restaurant_offers`, `discover_events`)
  - Latency badge (`284 ms`)
  - Source badge: `LIVE` (emerald) or `REPLAY` (amber)
- **Collapsible Body (expanded by default for latest step or toggleable):**
  - Tabs or stacked blocks for **Request JSON** and **Response JSON** (`<pre className="max-h-56 overflow-auto text-xs ...">`).
  - `"Copy JSON"` utility button.

### 6.2 `dashboard/components/inspector/McpTraceDrawer.tsx`
Props: `roomCode: string`, `isOpen: boolean`, `onClose: () => void`, `traceBundle: McpTraceBundle | null`, `isLoading: boolean`.
Renders the inspector drawer (`data-testid="mcp-trace-drawer"`):
- **Header Banner:**
  - Title: `"Under the Hood: Live Swiggy MCP Agent"`
  - Explicit Judge Label: `"Developer / Judge Inspector — Hidden from Students in Prod"`
  - Summary KPI strip: `Total Calls: 7`, `Total Latency: 1,420 ms`, `Live: 7 / Replay: 0`.
- **Pipeline Breadcrumb Pill Strip:**
  - Visualizes progress across the 4 canonical stages (`search_restaurants_dineout` -> `get_available_slots` -> `get_restaurant_offers` -> `discover_events`), lighting up stages as they execute!
- **Two Sub-Tabs:**
  1. **Live Tool Calls:** Ordered list of `<ToolCallStepCard />` items.
  2. **Zero-Spoiler Redaction Diff (`data-testid="redaction-diff-panel"`):** Side-by-side comparison showing which raw Dineout fields were **sealed** inside `mystery_token` vs. what sanitized clues and jittered radius were sent to the student UI.

---

## 7. Step 4: Split-Screen Layout & Realtime Trace Updates (`dashboard/`)

1. **`dashboard/hooks/useSquadRealtime.ts`:**
   - Expose `traceBundle` state and `refreshTrace()` helper.
   - Automatically call `fetchMcpTrace(roomCode)` when:
     - Drawer is opened, OR
     - Realtime receives `MATCH_READY`, `MATCH_REROLLED`, `PASS_REVEALED`, or `MCP_TRACE_APPENDED`.
2. **`dashboard/app/squad/[roomCode]/page.tsx`:**
   - Add toggle button in header / presenter bar: `"Under the Hood: Live Swiggy MCP Agent"` (`data-testid="toggle-trace-drawer-btn"`).
   - Responsive layout:
     - When `isTraceOpen === false`: centered mobile-first single column (`max-w-md mx-auto`).
     - When `isTraceOpen === true` on desktop (`lg:`): clean 2-column split screen (`grid-cols-1 lg:grid-cols-[440px_1fr] gap-6 max-w-6xl mx-auto`) with Squad UI on the left and `McpTraceDrawer` pinned on the right! On mobile viewports, `McpTraceDrawer` renders as a full-height slide-over modal.

---

## 8. Step 5: Phase 8 Playwright E2E Suite (`e2e/tests/phase8_trace_drawer.spec.ts`)

Write comprehensive Playwright tests verifying live MCP trace observability:

1. **Test 1 — Drawer Toggles & Initially Empty in `LOBBY_OPEN`:**
   - Create room -> click `[data-testid="toggle-trace-drawer-btn"]` -> assert `[data-testid="mcp-trace-drawer"]` opens cleanly with `"0 Tool Calls"` before match runs.
2. **Test 2 — Dineout MCP Steps Populate Automatically After `/match`:**
   - Host clicks `"Find Mystery Table"` with drawer open.
   - Assert drawer refreshes automatically and renders `[data-testid="mcp-trace-step"]` cards for:
     - `search_restaurants_dineout`
     - `get_available_slots`
     - `get_restaurant_offers`
   - Expand first step card -> assert Request JSON and Response JSON `<pre>` blocks are non-empty and latency (`ms`) badge is displayed.
3. **Test 3 — Redaction Diff Verification:**
   - Switch to `Zero-Spoiler Redaction Diff` tab inside drawer -> assert sealed fields (`name`, `address`, `exact_lat`, `exact_lng`) and sanitized `exposed_student_clues` render accurately.
4. **Test 4 — T-45 Reveal Appends `discover_events` (Swiggy Scenes MCP) Live:**
   - Pay shares to reach `MYSTERY_LOCKED`, then trigger `[data-testid="time-warp-btn"]`.
   - Assert drawer updates automatically with a new `Swiggy Scenes MCP` step for `discover_events` without manual drawer reload!

---

## 9. Phase 8 Verification Checklist & Exit Gate

### 9.1 Verification Commands
1. Typecheck & build dashboard:
   ```bash
   cd dashboard && npx tsc --noEmit && npm run build
   ```
2. Run Playwright E2E suite (`phases 0–8`):
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts tests/phase1_auth_gate.spec.ts tests/phase2_realtime_lobby.spec.ts tests/phase3_4_mcp_match.spec.ts tests/phase5_pass_reroll.spec.ts tests/phase6_7_reveal_flow.spec.ts tests/phase8_trace_drawer.spec.ts
   ```

### 9.2 Phase 8 Exit Criteria (Must Pass Before Phase 9)
- [ ] `GET /api/mcp-trace/{room_code}` returns ordered tool calls, latency metrics, live/replay status, and redaction diff (and returns `403` when `ENABLE_DEMO_CONTROLS=false`).
- [ ] `McpTraceDrawer` displays all 4 MCP stages (`search_restaurants_dineout -> get_available_slots -> get_restaurant_offers -> discover_events`) with expandable JSON payloads.
- [ ] Desktop split-screen mode renders mobile Squad UI alongside the live Trace Drawer cleanly for 1080p demo recording.
- [ ] `phase8_trace_drawer.spec.ts` and all prior Playwright suites pass cleanly.
