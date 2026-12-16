# Phase 0: Foundation, Monorepo Scaffold, Database Schema & Health Smoke Check

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Repository scaffold, Supabase schema + RLS foundation, FastAPI health service, Next.js App Router shell, Swiggy MCP pre-flight check, and Phase 0 Playwright smoke test (`phase0_health.spec.ts`)  
**Prerequisites:** Node.js `>= 20.x`, Python `>= 3.11`, Supabase project (URL, Anon Key, Service Role Key, JWT Secret), Google Gemini API Key  
**Aligned Structure:** `dashboard/` (Next.js App Router) + `backend/` (FastAPI + Python MCP SDK) + `supabase/schema.sql` + `e2e/` (Playwright)

---

## Table of Contents

1. [Phase 0 Objectives & Concept Alignment](#1-phase-0-objectives--concept-alignment)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Step 1: Root Hygiene & `.gitignore`](#3-step-1-root-hygiene--gitignore)
4. [Step 2: Supabase Schema & RLS Policies (`supabase/schema.sql`)](#4-step-2-supabase-schema--rls-policies-supabaseschemasql)
5. [Step 3: FastAPI Backend Scaffold & `/health` Endpoint (`backend/`)](#5-step-3-fastapi-backend-scaffold--health-endpoint-backend)
6. [Step 4: Next.js Frontend Shell & UI Primitives (`dashboard/`)](#6-step-4-nextjs-frontend-shell--ui-primitives-dashboard)
7. [Step 5: Swiggy MCP Connectivity Pre-Flight Check](#7-step-5-swiggy-mcp-connectivity-pre-flight-check)
8. [Step 6: Playwright E2E Smoke Suite (`e2e/`)](#8-step-6-playwright-e2e-smoke-suite-e2e)
9. [Phase 0 Verification Checklist & Exit Gate](#9-phase-0-verification-checklist--exit-gate)

---

## 1. Phase 0 Objectives & Concept Alignment

Before building the student verification gate (Phase 1), realtime multiplayer lobby (Phase 2), and live Swiggy Dineout/Scenes MCP matching (Phases 3–4), Phase 0 establishes a rock-solid, end-to-end wired skeleton across all three runtime layers (**Next.js Dashboard -> FastAPI Backend -> Supabase PostgreSQL**).

### Why Phase 0 Matters for MysteryTable
1. **Zero-Spoiler Data Boundary from Day 1:** `supabase/schema.sql` establishes `student_profiles`, `squad_rooms`, `squad_members`, `mystery_matches`, and `mcp_trace_logs` with strict Row-Level Security (RLS) so `mystery_matches` (where hidden restaurant identity lives until **T-45 minutes**) can never be queried directly from the browser.
2. **All-Inclusive Fixed-Tier Domain Modeling:** Database constraints enforce the exact product guardrails from the start: squads of **2–8** students, fixed all-inclusive tiers (**₹199 / ₹299 / ₹399**), `VEG` / `NON_VEG` dietary splits, and deterministic room status transitions.
3. **Early Swiggy MCP Pre-Flight:** Verifies whether Swiggy Dineout MCP (`search_restaurants_dineout`, `get_available_slots`, `get_restaurant_offers`) and Swiggy Scenes MCP (`discover_events`) endpoints and credentials are reachable from the Python runtime before Phase 3 integration begins.
4. **End-to-End Smoke Verification:** Proves CORS, env wiring, Supabase connectivity, and Playwright multi-context runner work cleanly via `e2e/tests/phase0_health.spec.ts`.

### Phase 0 Connectivity Flow

```mermaid
flowchart LR
    PW["Playwright Test\n(phase0_health.spec.ts)"] -->|"1. Open /"| Dash["Next.js Dashboard\n(localhost:3000)"]
    Dash -->|"2. GET /health"| API["FastAPI Backend\n(localhost:8000)"]
    API -->|"3. Service-Role Ping"| Supa[("Supabase PostgreSQL\n(schema.sql)")]
    API -.->|"4. Optional MCP Readiness"| MCP["Swiggy Dineout & Scenes MCP Config"]
    Supa -->|"OK"| API -->|"200 {status, db, mcp}"| Dash -->|"StatusBadge: Connected"| PW
```

---

## 2. Deliverables & Exact File Inventory

Only create/update the files belonging to Phase 0 (keeping later phase components cleanly scoped for Phases 1–8):

| Path | Purpose |
| :--- | :--- |
| `.gitignore` | Ignore `node_modules`, `.next`, `__pycache__`, `.venv`, `.env*`, Playwright artifacts |
| `supabase/schema.sql` | Full relational schema, constraints, indexes, triggers, and RLS policies |
| `backend/.env.example` | Backend environment template (Supabase, Gemini, Swiggy MCP, vault secrets) |
| `backend/requirements.txt` | Pinned Python dependencies (`fastapi`, `uvicorn`, `supabase`, `mcp`, `google-genai`, etc.) |
| `backend/core/config.py` | Typed `pydantic-settings` configuration loader |
| `backend/core/supabase_admin.py` | Service-role Supabase client singleton + DB health check helper |
| `backend/routers/health.py` | `GET /health` endpoint checking API, Supabase DB, and MCP configuration status |
| `backend/main.py` | FastAPI app initialization, CORS middleware, lifespan hooks, `/health` router mount |
| `dashboard/.env.example` | Frontend environment template (`NEXT_PUBLIC_SUPABASE_*`, `NEXT_PUBLIC_API_BASE_URL`) |
| `dashboard/package.json` | Next.js App Router, Tailwind CSS, Framer Motion, Leaflet, `qrcode.react`, `@supabase/ssr` |
| `dashboard/next.config.ts` | Next.js configuration |
| `dashboard/tailwind.config.ts` | Swiggy-inspired high-contrast dark theme tokens (`#FC8019` accent, surface hierarchy) |
| `dashboard/types/squad.ts` | Core TypeScript interfaces (`RoomStatus`, `BudgetTier`, `SquadRoom`, `MysteryClues`, `McpTraceLog`) |
| `dashboard/lib/supabaseClient.ts` | Browser Supabase client |
| `dashboard/lib/supabaseServer.ts` | Server-side Supabase client helper (`@supabase/ssr`) |
| `dashboard/lib/apiClient.ts` | Typed fetch wrapper calling FastAPI (`getHealth()` + auth header scaffolding) |
| `dashboard/components/ui/Navbar.tsx` | Top navigation bar with MysteryTable branding + live connectivity indicator |
| `dashboard/components/ui/StatusBadge.tsx` | Reusable pill badge (`healthy`, `degraded`, `locked`, `unveiled`, etc.) |
| `dashboard/components/ui/LoadingPulse.tsx` | Reusable skeleton / pulse indicator |
| `dashboard/app/layout.tsx` | Root App Router layout, dark theme styling, font configuration |
| `dashboard/app/page.tsx` | Landing page, Campus Gate preview, and live `/health` status widget |
| `e2e/.env.example` | Test URLs (`DASHBOARD_URL`, `API_URL`) and placeholder test student credentials |
| `e2e/playwright.config.ts` | Multi-context Playwright configuration |
| `e2e/fixtures/squad_fixtures.ts` | Campus coordinates, squad test presets, and edge-case fixtures |
| `e2e/tests/phase0_health.spec.ts` | Phase 0 E2E test verifying Dashboard -> FastAPI `/health` -> Supabase |

---

## 3. Step 1: Root Hygiene & `.gitignore`

Create `.gitignore` at the repository root (`MysteryTable/.gitignore`):

```gitignore
# Environments & Secrets
.env
.env.local
.env.*.local
!.env.example

# Node / Next.js (dashboard)
dashboard/node_modules/
dashboard/.next/
dashboard/out/
dashboard/build/
npm-debug.log*

# Python / FastAPI (backend)
backend/.venv/
backend/venv/
backend/__pycache__/
**/__pycache__/
*.py[cod]
.pytest_cache/

# Playwright / E2E
e2e/node_modules/
e2e/test-results/
e2e/playwright-report/
e2e/blob-report/

# OS & Editor
.DS_Store
.vscode/
.idea/
```

---

## 4. Step 2: Supabase Schema & RLS Policies (`supabase/schema.sql`)

Create `supabase/schema.sql` containing all five core tables defined in the planned architecture. Even though Phases 1–8 populate the full workflows, deploying the complete schema in Phase 0 ensures zero breaking migrations mid-hackathon.

### 4.1 Tables & Product Invariants
1. **`student_profiles`**:
   - `id` (`uuid`, PK referencing `auth.users(id)`), `email`, `display_name`, `college_domain`, `campus_id`, `is_verified` (`boolean`), `monthly_rerolls_remaining` (`int`, default `1`), `dinecash_balance_inr` (`int`, default `0`), `reroll_month_key` (`text`, e.g., `'2026-12'`), `created_at`.
2. **`squad_rooms`**:
   - `id` (`uuid`, PK), `room_code` (`text`, unique e.g. `'MYST-4821'`), `host_id` (`uuid` FK -> `student_profiles.id`), `campus_id` (`text`), `campus_lat` (`double precision`), `campus_lng` (`double precision`), `squad_size` (`int` check `between 2 and 8`), `budget_tier_inr` (`int` check `in (199, 299, 399)`), `vibe_tag` (`text`), `slot_time` (`timestamptz`), `hold_expires_at` (`timestamptz`), `excluded_venue_ids` (`text[]`), `status` (`text` check in `'LOBBY_OPEN'`, `'YIELD_MATCHED'`, `'PAYMENT_HOLD'`, `'MYSTERY_LOCKED'`, `'UNVEILED_T45'`, `'CHECKED_IN'`, `'CANCELLED_DINECASH'`), `created_at`, `updated_at`.
3. **`squad_members`**:
   - `id` (`uuid`, PK), `room_id` (`uuid` FK -> `squad_rooms.id`), `user_id` (`uuid` FK -> `student_profiles.id`), `dietary_pref` (`text` check in `'VEG'`, `'NON_VEG'`), `vibe_vote` (`text`), `payment_status` (`text` check in `'PENDING'`, `'PAID'`, `'REFUNDED'`), `paid_amount_inr` (`int`), `paid_at` (`timestamptz`), unique constraint `(room_id, user_id)`.
4. **`mystery_matches`**:
   - `id` (`uuid`, PK), `room_id` (`uuid` unique FK -> `squad_rooms.id`), `mystery_token` (`text` unique), `matched_venue_id` (`text`), `encrypted_venue_payload` (`text` — AES-GCM encrypted restaurant name, address, exact lat/lng, combo items, offer ID), `public_clues` (`jsonb`), `blurred_zone` (`jsonb` — jittered `anchor_lat`, `anchor_lng`, `radius_meters`), `qr_signature` (`text`), `reveal_at` (`timestamptz`), `scenes_event_payload` (`jsonb`), `is_revealed` (`boolean` default `false`), `created_at`.
5. **`mcp_trace_logs`**:
   - `id` (`uuid`, PK), `room_id` (`uuid` FK -> `squad_rooms.id`), `mcp_server` (`text` — `'swiggy-dineout'` or `'swiggy-scenes'`), `tool_name` (`text`), `request_payload` (`jsonb`), `response_payload` (`jsonb`), `latency_ms` (`int`), `is_cached_replay` (`boolean` default `false`), `created_at`.

### 4.2 Critical RLS Rules in `supabase/schema.sql`
- Enable RLS on **all 5 tables**.
- `student_profiles`: Authenticated user can `SELECT` / `UPDATE` only their own row (`auth.uid() = id`).
- `squad_rooms` & `squad_members`: Authenticated users who belong to a room (or the host) can `SELECT` that room and its member roster for Supabase Realtime synchronization.
- `mystery_matches`: **NO `SELECT` policy for `anon` or `authenticated`.** Only FastAPI using `SUPABASE_SERVICE_ROLE_KEY` can read/write `mystery_matches`, guaranteeing venue identity cannot leak to browser DevTools prior to `T-45`.
- `mcp_trace_logs`: Read-only via FastAPI `/api/mcp-trace/{room_code}` (or restricted judge inspector policy), written exclusively by FastAPI service role.
- Include an `updated_at` trigger function on `squad_rooms` and indexes on `squad_rooms(room_code)`, `squad_members(room_id)`, and `mcp_trace_logs(room_id, created_at)`.
- Add `squad_rooms` and `squad_members` to the `supabase_realtime` publication (`alter publication supabase_realtime add table public.squad_rooms, public.squad_members;`) so Phase 2 realtime subscriptions work immediately.

---

## 5. Step 3: FastAPI Backend Scaffold & `/health` Endpoint (`backend/`)

### 5.1 `backend/requirements.txt`
Include cleanly pinned dependencies for Phase 0 and upcoming phases:
```txt
fastapi>=0.115.0
uvicorn[standard]>=0.32.0
pydantic>=2.9.0
pydantic-settings>=2.6.0
supabase>=2.9.0
python-jose[cryptography]>=3.3.0
cryptography>=43.0.0
httpx>=0.27.2
mcp>=1.1.0
google-genai>=0.5.0
pytest>=8.3.0
pytest-asyncio>=0.24.0
```

### 5.2 `backend/.env.example`
```env
APP_ENV=development
API_HOST=0.0.0.0
API_PORT=8000
CORS_ORIGINS=http://localhost:3000

# Supabase
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-supabase-jwt-secret

# AI & Swiggy MCP
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
SWIGGY_MCP_TRANSPORT=streamable_http
SWIGGY_DINEOUT_MCP_URL=https://mcp.swiggy.com/dineout
SWIGGY_SCENES_MCP_URL=https://mcp.swiggy.com/scenes
SWIGGY_MCP_AUTH_TOKEN=
ENABLE_MCP_REPLAY_FALLBACK=true

# Mystery Vault & Demo Flags
MYSTERY_VAULT_KEY=replace-with-32-byte-base64-key
QR_SIGNING_SECRET=replace-with-hmac-secret
ENABLE_DEMO_STUDENT_BYPASS=true
```

### 5.3 `backend/core/config.py`
- Implement `Settings(BaseSettings)` using `pydantic_settings` reading `.env`.
- Expose computed `cors_origins_list` parsing comma-separated `CORS_ORIGINS`.
- Provide safe defaults for non-secret demo flags while keeping Supabase keys required (or gracefully reporting `unconfigured` in `/health` if running offline diagnostics).

### 5.4 `backend/core/supabase_admin.py`
- Initialize a singleton `Client` using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.
- Implement `async def check_supabase_health() -> dict`:
  - Executes a lightweight query (`supabase.table("squad_rooms").select("id").limit(1).execute()`) wrapped in `asyncio.to_thread` with a 3-second timeout.
  - Returns `{"status": "connected", "latency_ms": <int>}` on success, or `{"status": "error", "detail": "..."}` on failure (without leaking secrets).

### 5.5 `backend/routers/health.py`
- Endpoint: `GET /health`
- Response schema (`200 OK` if API + DB connected; `503 Service Unavailable` if DB fails):
```json
{
  "status": "ok",
  "service": "mysterytable-api",
  "environment": "development",
  "timestamp": "2026-12-16T11:25:00+05:30",
  "checks": {
    "supabase_db": {
      "status": "connected",
      "latency_ms": 42
    },
    "mcp_config": {
      "transport": "streamable_http",
      "dineout_configured": true,
      "scenes_configured": true,
      "replay_fallback_enabled": true
    },
    "llm_config": {
      "model": "gemini-2.5-flash",
      "configured": true
    }
  }
}
```

### 5.6 `backend/main.py`
- Instantiate `FastAPI(title="Swiggy MysteryTable API", version="0.1.0", lifespan=lifespan)`.
- Configure `CORSMiddleware` with `allow_origins=settings.cors_origins_list`, `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`.
- Mount `health.router` at root (`/health`).
- Log startup configuration summary (URLs masked) inside `lifespan`.

---

## 6. Step 4: Next.js Frontend Shell & UI Primitives (`dashboard/`)

### 6.1 `dashboard/package.json` & Dependencies
Initialize Next.js (App Router, TypeScript, Tailwind CSS) with core dependencies required across Phase 0 and the full app:
- Runtime: `next`, `react`, `react-dom`, `@supabase/supabase-js`, `@supabase/ssr`, `framer-motion`, `lucide-react`, `leaflet`, `react-leaflet`, `qrcode.react`
- Dev: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `@types/leaflet`, `tailwindcss`, `postcss`, `autoprefixer`

### 6.2 `dashboard/.env.example`
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_ENABLE_DEMO_CONTROLS=true
```

### 6.3 `dashboard/tailwind.config.ts` & Theme Tokens
Configure Swiggy Dineout/Scenes-inspired high-contrast dark theme tokens:
- Background canvas: `#0B0D12` (deep obsidian)
- Surface card: `#141821` with subtle border `#232938`
- Primary Swiggy Orange accent: `#FC8019`
- Scenes Purple accent: `#7C3AED`
- Success Lock Emerald: `#10B981`

### 6.4 Core `lib/` and `types/`
1. **`dashboard/types/squad.ts`**:
   - Define `RoomStatus`, `BudgetTierInr` (`199 | 299 | 399`), `DietaryPref` (`"VEG" | "NON_VEG"`), `VibeTag`, `HealthResponse`, `SquadRoom`, `SquadMember`, `MysteryClues`, `RevealPayload`, `McpTraceStep`.
2. **`dashboard/lib/supabaseClient.ts`**:
   - Exports browser singleton via `createBrowserClient` from `@supabase/ssr`.
3. **`dashboard/lib/supabaseServer.ts`**:
   - Exports async server client via `createServerClient` + Next.js `cookies()` for Route Handlers and Middleware (Phase 1).
4. **`dashboard/lib/apiClient.ts`**:
   - Typed fetch wrapper targeting `process.env.NEXT_PUBLIC_API_BASE_URL`.
   - Phase 0 implements `fetchHealth(): Promise<HealthResponse>` with `cache: "no-store"` and clean timeout/error handling.

### 6.5 UI Primitives (`dashboard/components/ui/`)
1. **`Navbar.tsx`**:
   - Displays **Swiggy MysteryTable** wordmark, campus badge (`Campus Beta`), and a live backend connectivity status pill (`data-testid="system-health-badge"`).
2. **`StatusBadge.tsx`**:
   - Supports variants: `healthy` (emerald), `degraded` (amber), `offline` (rose), `mystery` (orange), `scenes` (violet).
3. **`LoadingPulse.tsx`**:
   - Animated pulse skeleton / status dot used while `/health` or room data resolves.

### 6.6 `dashboard/app/layout.tsx` & `dashboard/app/page.tsx`
- **`layout.tsx`**: Sets dark theme body classes, metadata (`Swiggy MysteryTable — Opaque Campus Dining`), and renders `<Navbar />` inside a responsive mobile-first shell (`max-w-md` centered primary flow with room to expand for desktop Trace Drawer).
- **`page.tsx`**:
  - Hero summary explaining the **3-step MysteryTable loop** (Squad Lobby -> Prepaid ₹199/₹299/₹399 Pass -> T-45 Reveal + Swiggy Scenes).
  - Primary CTAs (`Enter Campus Gate` -> `/login`, `Create / Join Squad` -> `/lobby`) styled cleanly as entry points for Phases 1–2.
  - **Live System Connectivity Card** (client component or hydrated status widget) calling `GET /health` on FastAPI and displaying:
    - FastAPI status (`ok`)
    - Supabase DB status (`connected` + latency in ms)
    - Swiggy MCP & Gemini readiness flags

---

## 7. Step 5: Swiggy MCP Connectivity Pre-Flight Check

Before writing Phase 3 code, verify external Swiggy MCP access from the `backend/` Python environment so there are zero surprises on Day 3:

1. **Test MCP Discovery Script (one-off check in `backend/`):**
   - Connect using `mcp.ClientSession` to `SWIGGY_DINEOUT_MCP_URL` and `SWIGGY_SCENES_MCP_URL`.
   - List available tools (`session.list_tools()`) and confirm exact names and input schemas for:
     - `search_restaurants_dineout`
     - `get_available_slots`
     - `get_restaurant_offers`
     - `discover_events`
2. **Record Real Campus Snapshots:**
   - Capture one real response payload around your campus coordinates (lat/lng) into `backend/data/mcp_snapshots/` (for offline/rate-limit fallback during demo recording).
3. **If Auth/OAuth Is Required:**
   - Document token expiry behavior and verify whether MCP calls run cleanly headless inside FastAPI.

---

## 8. Step 6: Playwright E2E Smoke Suite (`e2e/`)

### 8.1 `e2e/.env.example`
```env
DASHBOARD_URL=http://localhost:3000
API_URL=http://localhost:8000
TEST_STUDENT_A_EMAIL=student.a@campus.ac.in
TEST_STUDENT_B_EMAIL=student.b@campus.ac.in
```

### 8.2 `e2e/playwright.config.ts`
- Configure `testDir: './tests'`, `timeout: 30_000`, `use: { baseURL: process.env.DASHBOARD_URL || 'http://localhost:3000', trace: 'on-first-retry' }`.
- Configure `webServer` entries (or manual local run instructions) for FastAPI (`uvicorn main:app --port 8000`) and Next.js (`npm run dev -- --port 3000`).

### 8.3 `e2e/fixtures/squad_fixtures.ts`
- Export shared test constants (`CAMPUS_COORDS`, `SAMPLE_SQUAD_VOTES`, `BUDGET_TIERS: [199, 299, 399]`) reused across Phases 0–9.

### 8.4 `e2e/tests/phase0_health.spec.ts`
Verify the full vertical slice across Dashboard, FastAPI, and Supabase:
1. **Direct API Health Check:** Request `GET ${API_URL}/health` via Playwright `request` context; assert HTTP `200`, `body.status === 'ok'`, and `body.checks.supabase_db.status === 'connected'`.
2. **Dashboard Render & Live Wiring Check:** Navigate to `/` on `DASHBOARD_URL`; assert page title/branding renders, no console/page errors occur, and `[data-testid="system-health-badge"]` transitions to `Connected` (confirming browser -> FastAPI CORS + `/health` round-trip succeeds).
3. **Database Schema Verification Check:** Confirm `supabase_db.status` is not failing due to missing `squad_rooms` table (because `check_supabase_health()` queries `squad_rooms`).

---

## 9. Phase 0 Verification Checklist & Exit Gate

Run these exact commands after implementing Phase 0 files:

### 9.1 Start Services
1. Apply `supabase/schema.sql` inside your Supabase SQL Editor and confirm all 5 tables exist with RLS enabled.
2. Start Backend:
   ```bash
   cd backend
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env   # fill Supabase, Gemini & Vault secrets
   uvicorn main:app --reload --port 8000
   ```
3. Start Dashboard:
   ```bash
   cd dashboard
   npm install
   cp .env.example .env.local   # fill Supabase URL/anon key & API base URL
   npm run dev -- --port 3000
   ```

### 9.2 Run Smoke Checks
1. Verify FastAPI health directly:
   ```bash
   curl -s http://localhost:8000/health
   ```
   Expected: HTTP `200` with `"supabase_db": {"status": "connected", ...}`.
2. Run Next.js TypeScript & build sanity check:
   ```bash
   cd dashboard && npx tsc --noEmit
   ```
3. Run Phase 0 Playwright E2E test:
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts
   ```

### 9.3 Phase 0 Exit Criteria (Must Pass Before Phase 1)
- [ ] `supabase/schema.sql` executed cleanly with all 5 tables, RLS enabled, and realtime publication active.
- [ ] `GET http://localhost:8000/health` returns `200 OK` with `"supabase_db": "connected"`.
- [ ] `http://localhost:3000` renders with zero console/CORS errors and displays live backend + database connectivity status.
- [ ] `npx playwright test tests/phase0_health.spec.ts` passes cleanly.
- [ ] Swiggy Dineout & Scenes MCP endpoint reachability tested (or fallback snapshot readiness confirmed).
