# Technical Requirements Document (TRD): Swiggy MysteryTable

**Product:** Swiggy MysteryTable  
**Reference PRD:** [`docs/PRD.md`](./PRD.md)  
**Document Version:** 1.0  
**Last Updated:** December 16, 2026  
**Stack:** Next.js (App Router, TypeScript) | Tailwind CSS + shadcn/ui | Framer Motion | Leaflet | `qrcode.react` | Python 3.11+ / FastAPI | Official `mcp` Python SDK | Gemini 2.5 Flash | Supabase (Auth, Realtime, PostgreSQL)

---

## Table of Contents

1. [Architecture Overview & Tech Stack](#1-architecture-overview--tech-stack)
2. [Proposed Repository Structure](#2-proposed-repository-structure)
3. [Authentication & Security Boundary](#3-authentication--security-boundary)
4. [FastAPI Backend Design](#4-fastapi-backend-design)
5. [Swiggy MCP Client & Resilience Layer](#5-swiggy-mcp-client--resilience-layer)
6. [Yield Scoring & Gemini 2.5 Flash Combo Synthesizer](#6-yield-scoring--gemini-25-flash-combo-synthesizer)
7. [Cryptography, Coordinate Jittering & QR Signing](#7-cryptography-coordinate-jittering--qr-signing)
8. [Database Schema, Indexes & RLS Policies (Supabase)](#8-database-schema-indexes--rls-policies-supabase)
9. [Supabase Realtime Multiplayer Protocol](#9-supabase-realtime-multiplayer-protocol)
10. [Next.js Frontend Architecture](#10-nextjs-frontend-architecture)
11. [Environment Variables & Deployment Topology](#11-environment-variables--deployment-topology)
12. [Testing & Verification Strategy](#12-testing--verification-strategy)

---

## 1. Architecture Overview & Tech Stack

### 1.1 System Topology

```mermaid
flowchart TB
    subgraph Browser["Client Browsers (Next.js App Router)"]
        NextUI["Next.js Pages & Components\n(Tailwind + shadcn/ui + Framer Motion)"]
        Leaflet["Leaflet Map (dynamic ssr:false)"]
        QRGen["QR Generator (qrcode.react)"]
        SupaClient["@supabase/ssr + supabase-js\n(Auth + Realtime WebSocket)"]
    end

    subgraph Supabase["Supabase Cloud"]
        SupaAuth["Supabase Auth (JWT / GoTrue)"]
        SupaRT["Supabase Realtime (Broadcast + Presence)"]
        SupaDB[("PostgreSQL 15 + RLS")]
    end

    subgraph FastAPI["FastAPI Backend Service (Python 3.11+)"]
        APIRoutes["REST Routers\n(/squad, /demo, /mcp)"]
        AuthDep["JWT Verifier Middleware"]
        YieldSvc["Yield Scorer & State Machine"]
        CryptoSvc["Vault Crypto (AES-GCM + HMAC)"]
        LLMSvc["Gemini 2.5 Flash Client\n(Structured JSON Output)"]
        MCPMgr["MCP Session Manager\n(mcp Python SDK)"]
        ReplayCache["Snapshot Replay Cache\n(Fallback Layer)"]
    end

    subgraph External["External Services"]
        DineoutMCP["Swiggy Dineout MCP Server"]
        ScenesMCP["Swiggy Scenes MCP Server"]
        GeminiAPI["Google Gemini API"]
    end

    NextUI --> SupaClient
    NextUI --> Leaflet
    NextUI --> QRGen
    SupaClient <-->|"JWT Sign-In"| SupaAuth
    SupaClient <-->|"WSS Room Channel"| SupaRT
    NextUI -->|"HTTPS + Bearer JWT"| APIRoutes

    APIRoutes --> AuthDep
    APIRoutes --> YieldSvc
    YieldSvc --> CryptoSvc
    YieldSvc --> LLMSvc
    YieldSvc --> MCPMgr
    YieldSvc -->|"Service Role / psycopg"| SupaDB
    YieldSvc -->|"Broadcast State Events"| SupaRT

    LLMSvc --> GeminiAPI
    MCPMgr <-->|"MCP Protocol"| DineoutMCP
    MCPMgr <-->|"MCP Protocol"| ScenesMCP
    MCPMgr -.->|"On Timeout / 5xx"| ReplayCache
```

### 1.2 Stack Component Matrix

| Layer | Technology | Version / SDK | Responsibility |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | Next.js (App Router) | `15.x` / React `19.x` / TS `5.x` | SSR/CSR routing, squad lobby, countdown, reveal views |
| **UI & Animation** | Tailwind CSS, shadcn/ui, Framer Motion | `tailwindcss`, `framer-motion` | Mobile-first UI cards, trace drawer, 3D T-45 card-flip |
| **Maps & QR** | Leaflet, `react-leaflet`, `qrcode.react` | `leaflet`, `qrcode.react` | Jittered clue radius circle & revealed venue pin + QR pass |
| **Auth, DB, Realtime** | Supabase | `@supabase/supabase-js`, PostgreSQL 15 | Student auth, persistent storage, WebSocket room sync |
| **Backend API** | FastAPI + Uvicorn | `fastapi`, `pydantic>=2`, `uvicorn` | Business logic, state machine, token sealing, MCP orchestration |
| **MCP Client** | Official MCP Python SDK | `mcp` | Connects to Swiggy Dineout & Scenes MCP tools |
| **LLM Orchestration** | Gemini 2.5 Flash | `google-genai` | Structured JSON combo synthesis & non-spoiler clue generation |

---

## 2. Proposed Repository Structure

```text
MysteryTable/
├── README.md
├── LICENSE
├── docs/
│   ├── PRD.md
│   └── TRD.md
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
├── apps/
│   ├── web/                          # Next.js App Router Frontend
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── .env.example
│   │   └── src/
│   │       ├── app/
│   │       │   ├── layout.tsx
│   │       │   ├── page.tsx          # Landing + Student Auth + Create/Join Room
│   │       │   └── room/[code]/
│   │       │       └── page.tsx      # Unified Lobby -> Locked Pass -> T-45 Reveal
│   │       ├── components/
│   │       │   ├── lobby/
│   │       │   ├── pass/
│   │       │   ├── map/              # Dynamic Leaflet components (ssr: false)
│   │       │   ├── demo/             # Presenter simulator + MCP Trace Drawer
│   │       │   └── ui/               # shadcn/ui primitives
│   │       ├── hooks/
│   │       │   └── useSquadRoom.ts   # Realtime subscription + state hydration
│   │       └── lib/
│   │           ├── api.ts            # Typed FastAPI fetch wrapper
│   │           └── supabase.ts       # Browser Supabase client
│   └── api/                          # FastAPI Python Backend
│       ├── pyproject.toml
│       ├── .env.example
│       ├── data/
│       │   └── mcp_snapshots/        # Deterministic fallback MCP snapshots
│       ├── app/
│       │   ├── main.py               # FastAPI app, CORS, lifespan MCP init
│       │   ├── core/
│       │   │   ├── config.py         # Pydantic BaseSettings
│       │   │   ├── security.py       # Supabase JWT verification
│       │   │   └── crypto.py         # AES-GCM vault, jitter math, QR HMAC
│       │   ├── db/
│       │   │   └── supabase.py       # Async Supabase / Postgres repository
│       │   ├── models/
│       │   │   └── schemas.py        # Pydantic v2 API & LLM schemas
│       │   ├── services/
│       │   │   ├── mcp_client.py     # Official mcp SDK client + replay fallback
│       │   │   ├── yield_engine.py   # Candidate scoring & state transitions
│       │   │   ├── llm_synthesizer.py# Gemini 2.5 Flash structured combo & clues
│       │   │   └── realtime.py       # Broadcast trigger to Supabase Realtime
│       │   └── routers/
│       │       ├── squad.py          # /api/squad/*
│       │       ├── demo.py           # /api/demo/fast-forward
│       │       └── mcp_trace.py      # /api/mcp/trace/*
│       └── tests/
│           ├── test_crypto_and_jitter.py
│           ├── test_state_machine.py
│           └── test_sanitizer.py
```

---

## 3. Authentication & Security Boundary

### 3.1 Auth Flow
1. User authenticates in Next.js via **Supabase Auth** (Email OTP / Magic Link for `.edu` / `.ac.in` addresses, plus a demo-mode student profile verification endpoint gated behind `ENABLE_DEMO_STUDENT_BYPASS=true`).
2. Next.js includes the Supabase access token (`Authorization: Bearer <jwt>`) on all calls to FastAPI.
3. FastAPI validates the JWT in `app/core/security.py` using `SUPABASE_JWT_SECRET` (HS256) or Supabase JWKS (`ES256`/`RS256`), extracting `user_id` (`sub`) and verifying `is_student_verified` in the `users` table before permitting `create`, `join`, `match`, or `pay`.

### 3.2 Zero-Spoiler Isolation Rule
- The Next.js client **never** receives `venue_id`, `name`, `address`, `exact_lat`, `exact_lng`, or `offer_id` prior to `is_revealed == true`.
- Direct Supabase table reads from the browser (`supabase-js`) are restricted via **RLS**: `mystery_passes` is **completely unreadable** by `anon` and `authenticated` roles. Only FastAPI (using `SUPABASE_SERVICE_ROLE_KEY`) reads `mystery_passes` and returns a sanitized projection based on `now >= reveal_at`.

---

## 4. FastAPI Backend Design

### 4.1 Core State Machine Rules
Every transition in `services/yield_engine.py` must validate the current `squad_rooms.status` under a database row lock (`SELECT ... FOR UPDATE`) to prevent race conditions when two squad members pay or trigger reveal simultaneously:

| Current State | Trigger | Guard Condition | Next State | Side Effects |
| :--- | :--- | :--- | :--- | :--- |
| `LOBBY_OPEN` | `POST /match` | `member_count >= 2` | `YIELD_MATCHED` | Calls Dineout MCP + Gemini; creates sealed `mystery_passes` row |
| `YIELD_MATCHED` | `POST /pay` | First member pays | `PAYMENT_HOLD` | Sets `hold_expires_at = now + 15m`; updates member `PAID` |
| `PAYMENT_HOLD` | `POST /pay` | `paid_count < squad_size` & `now <= hold_expires_at` | `PAYMENT_HOLD` | Updates member `PAID`; broadcasts `PAYMENT_UPDATED` |
| `PAYMENT_HOLD` | `POST /pay` | `paid_count == squad_size` | `MYSTERY_LOCKED` | Clears hold expiry; generates `qr_signature` |
| `PAYMENT_HOLD` | Hold Expiry | `now > hold_expires_at` | `LOBBY_OPEN` | Refunds pending holds; invalidates pass |
| `MYSTERY_LOCKED` | `POST /reroll` | `now < reveal_at` & `tokens_remaining >= 1` | `MYSTERY_LOCKED` | Decrements `re_roll_ledger`; excludes prior `venue_id`; re-matches |
| `MYSTERY_LOCKED` | `POST /cancel` | `now < reveal_at` | `CANCELLED_DINECASH` | Credits `dinecash_balance_inr` (90% of paid); releases slot |
| `MYSTERY_LOCKED` | `POST /reveal` | `now >= reveal_at` (or `/demo/fast-forward`) | `UNVEILED_T45` | Calls Scenes MCP `discover_events`; decrypts venue; broadcasts `PASS_REVEALED` |

### 4.2 Standardized Error Envelope
All FastAPI HTTP errors return a consistent JSON schema:

```json
{
  "error": {
    "code": "POST_REVEAL_LOCKED",
    "message": "Venue has already been unveiled at T-45. Passes are locked for kitchen prep.",
    "request_id": "req_7c19f20a"
  }
}
```

Key domain error codes:
- `403 STUDENT_NOT_VERIFIED`
- `404 ROOM_NOT_FOUND`
- `409 HOLD_EXPIRED`
- `409 POST_REVEAL_LOCKED` (blocks re-roll or cancel after T-45)
- `409 NO_REROLL_TOKENS`
- `422 NO_ELIGIBLE_VENUES` (includes suggested fallback tier/radius in `details`)

---

## 5. Swiggy MCP Client & Resilience Layer

### 5.1 Transport & Session Lifecycle (`services/mcp_client.py`)
Using the official `mcp` Python SDK (`mcp.ClientSession`):
- Configured via environment variables supporting **Streamable HTTP / SSE** (`SWIGGY_DINEOUT_MCP_URL`, `SWIGGY_SCENES_MCP_URL`) or **stdio** command transport (`SWIGGY_MCP_TRANSPORT=stdio|sse|streamable_http`).
- Auth headers/tokens injected from server-side secrets (`SWIGGY_MCP_AUTH_TOKEN`), never exposed to the browser.

### 5.2 Parallel Execution & Timeout Budget

```python
# Conceptual orchestration flow in services/mcp_client.py
# 1. search_restaurants_dineout(lat, lng, radius_km=5.0) -> top N candidates (rating >= 4.2)
# 2. Fan out per-venue calls concurrently with asyncio.gather + 8.0s timeout:
#    - get_available_slots(restaurant_id, date, start_time="14:30", end_time="18:30", party_size=squad_size)
#    - get_restaurant_offers(restaurant_id)
# 3. On T-45 reveal:
#    - discover_events(lat=venue_lat, lng=venue_lng, date=slot_date, start_after="18:00")
```

### 5.3 Trace Logging & Snapshot Fallback
Every MCP invocation is wrapped in a timing & audit decorator:
1. Records `request_payload`, `started_at`, `latency_ms`.
2. On success: stores normalized `response_payload` (`is_cached_replay = false`) into `mcp_trace_logs`.
3. On `TimeoutError` / `McpError` / connection refusal (if `ENABLE_MCP_REPLAY_FALLBACK=true`): loads the matching campus snapshot from `data/mcp_snapshots/` and logs `is_cached_replay = true` with the failure reason in trace metadata so judges see complete transparency in the Trace Drawer.

---

## 6. Yield Scoring & Gemini 2.5 Flash Combo Synthesizer

### 6.1 Deterministic Yield Scoring Function
Before calling Gemini, `services/yield_engine.py` filters and ranks candidate restaurants deterministically:
- **Hard Filters:**
  - `rating >= 4.2`
  - `distance_km <= 5.0` (and `commute_minutes <= 20` when travel estimate is available)
  - Available slot matching `slot_time ± 30 mins` for `squad_size`
  - `venue_id` not in `excluded_venue_ids` (from previous re-rolls in this room)
- **Composite Yield Score (0.0 – 1.0):**

$$\text{Score} = 0.35 \cdot \text{OfferHeadroom} + 0.25 \cdot \text{VibeMatch} + 0.25 \cdot \text{RatingNorm} + 0.15 \cdot \text{ProximityNorm}$$

### 6.2 Gemini 2.5 Flash Structured Output
The top-ranked candidate's menu/offer context + squad constraints (`squad_size`, `veg_count`, `non_veg_count`, `budget_tier_inr`, `vibe_tag`) are passed to **Gemini 2.5 Flash** (`gemini-2.5-flash`) using `google-genai` with `response_mime_type="application/json"` and a strict Pydantic `response_schema`:

```python
class SynthesizedMysteryOutput(BaseModel):
    veg_combo_items: list[str]      # Exact items allocated for veg_count members
    non_veg_combo_items: list[str]  # Exact items allocated for non_veg_count members
    estimated_retail_value_inr: int # e.g. 420 per head vs 199 Mystery price
    public_clues: list[str]         # 3 concise non-identifying clues
    cuisine_highlight_tags: list[str]
```

### 6.3 Post-LLM Anti-Spoiler Sanitizer
Before persisting `public_clues`, `core/crypto.py` runs `sanitize_clues(clues, venue_name, address, locality_tokens)`:
- Case-insensitive substring and token checks against every word (>= 4 chars) in `venue_name` and street/building tokens in `address`.
- If any forbidden token appears in a generated clue, it is automatically replaced with a safe category descriptor (e.g., *"artisan cafe in a popular student hangout hub"*), guaranteeing zero leakage even if the LLM hallucinates a clue containing the venue name.

---

## 7. Cryptography, Coordinate Jittering & QR Signing

### 7.1 Venue Vault Encryption (`AES-256-GCM`)
- `encrypted_venue_payload` serializes `{venue_id, name, address, exact_lat, exact_lng, rating, offer_id, combo_breakdown}` as JSON and encrypts it using `AESGCM(MYSTERY_VAULT_KEY)` with a random 96-bit nonce stored alongside the ciphertext (`base64`).
- Decryption occurs **only** inside `POST /api/squad/{room_code}/reveal` after verifying `now >= reveal_at`.

### 7.2 Anti-Triangulation Coordinate Jittering
If a map draws a circle centered on the exact restaurant `(lat, lng)`, any user can infer the venue at the center of the circle. To prevent this:
1. Sample random bearing $\theta \sim \text{Uniform}(0, 2\pi)$ and offset distance $d \sim \text{Uniform}(350\text{ m}, 650\text{ m})$.
2. Compute `anchor_lat, anchor_lng` shifted by $(d, \theta)$ from the true venue coordinates.
3. Return `blurred_zone_json = {"anchor_lat": ..., "anchor_lng": ..., "radius_meters": 950}`.
4. The true venue remains guaranteed inside the 950m circle without ever lying at its geometric center.

### 7.3 QR Check-In Pass Signature
At lock time, FastAPI generates:
- `qr_payload_raw = f"MYST|{room_code}|{squad_size}PAX|{veg_count}V{non_veg_count}NV|{budget_tier_inr}"`
- `sig = hmac.new(QR_SIGNING_SECRET, qr_payload_raw.encode(), hashlib.sha256).hexdigest()[:12]`
- Final encoded string (revealed only at T-45): `f"{qr_payload_raw}|{sig}"`

---

## 8. Database Schema, Indexes & RLS Policies (Supabase)

### 8.1 PostgreSQL Migration (`supabase/migrations/001_initial_schema.sql`)

```sql
create extension if not exists "pgcrypto";

create table public.users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  campus_id text not null default 'blr-koramangala',
  is_student_verified boolean not null default false,
  dinecash_balance_inr integer not null default 0 check (dinecash_balance_inr >= 0),
  created_at timestamptz not null default now()
);

create table public.squad_rooms (
  room_id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  host_user_id uuid not null references public.users(user_id),
  campus_id text not null,
  squad_size integer not null check (squad_size between 2 and 8),
  budget_tier_inr integer not null check (budget_tier_inr in (199, 299, 399)),
  vibe_tag text not null,
  slot_time timestamptz not null,
  hold_expires_at timestamptz,
  excluded_venue_ids text[] not null default '{}',
  status text not null default 'LOBBY_OPEN' check (
    status in (
      'LOBBY_OPEN',
      'YIELD_MATCHED',
      'PAYMENT_HOLD',
      'MYSTERY_LOCKED',
      'UNVEILED_T45',
      'CHECKED_IN',
      'CANCELLED_DINECASH'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.squad_members (
  member_id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.squad_rooms(room_id) on delete cascade,
  user_id uuid not null references public.users(user_id),
  dietary_pref text not null check (dietary_pref in ('VEG', 'NON_VEG')),
  vibe_vote text,
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING', 'PAID', 'REFUNDED')),
  paid_amount_inr integer not null default 0,
  paid_at timestamptz,
  unique (room_id, user_id)
);

create table public.mystery_passes (
  pass_id uuid primary key default gen_random_uuid(),
  room_id uuid not null unique references public.squad_rooms(room_id) on delete cascade,
  mystery_token text not null unique,
  matched_venue_id text not null,
  encrypted_venue_payload text not null,
  public_clues_json jsonb not null,
  blurred_zone_json jsonb not null,
  qr_signature text,
  reveal_at timestamptz not null,
  paired_scenes_event_json jsonb,
  is_revealed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.mcp_trace_logs (
  trace_id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.squad_rooms(room_id) on delete cascade,
  mcp_server text not null,
  tool_name text not null,
  request_payload jsonb not null,
  response_payload jsonb not null,
  latency_ms integer not null,
  is_cached_replay boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.re_roll_ledger (
  ledger_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(user_id) on delete cascade,
  month_key text not null,
  tokens_remaining integer not null default 1 check (tokens_remaining >= 0),
  unique (user_id, month_key)
);

create index idx_squad_rooms_code on public.squad_rooms(room_code);
create index idx_squad_members_room on public.squad_members(room_id);
create index idx_mcp_trace_room_created on public.mcp_trace_logs(room_id, created_at asc);

-- Strict Row-Level Security
alter table public.users enable row level security;
alter table public.squad_rooms enable row level security;
alter table public.squad_members enable row level security;
alter table public.mystery_passes enable row level security;
alter table public.mcp_trace_logs enable row level security;
alter table public.re_roll_ledger enable row level security;

-- Users can read their own profile
create policy "users_read_own" on public.users
  for select using (auth.uid() = user_id);

-- Room members can read room and member roster directly if needed;
-- mystery_passes has NO client select policy (FastAPI service role only).
create policy "members_read_room" on public.squad_rooms
  for select using (
    exists (
      select 1 from public.squad_members m
      where m.room_id = squad_rooms.room_id and m.user_id = auth.uid()
    )
  );

create policy "members_read_roster" on public.squad_members
  for select using (
    exists (
      select 1 from public.squad_members m
      where m.room_id = squad_members.room_id and m.user_id = auth.uid()
    )
  );
```

---

## 9. Supabase Realtime Multiplayer Protocol

### 9.1 Channel Topology
- **Channel Name:** `room:{room_code}`
- **Auth:** Authenticated Supabase client joins channel upon mounting `/room/[code]`.

### 9.2 Event Payloads
FastAPI triggers HTTP Broadcast via Supabase Realtime REST API (or client-side broadcast after verified API success, with client immediately calling `GET /api/squad/{room_code}` to hydrate authoritative state):

| Event Name | Payload | Client Action |
| :--- | :--- | :--- |
| `ROOM_UPDATED` | `{ "room_code": "MYST-4821", "status": "...", "ts": "..." }` | Re-fetch `GET /api/squad/{room_code}` |
| `MATCH_READY` | `{ "room_code": "MYST-4821", "mystery_token": "..." }` | Transition UI to Clue + Payment Lock view |
| `PAYMENT_UPDATED` | `{ "paid_count": 3, "squad_size": 4, "hold_expires_at": "..." }` | Update progress bar & member badges |
| `PASS_REVEALED` | `{ "room_code": "MYST-4821", "reveal_ts": "..." }` | Fetch revealed payload & play Framer Motion 3D flip |
| `MCP_TRACE_APPENDED` | `{ "tool_name": "discover_events" }` | Refresh `/api/mcp/trace/{room_code}` if drawer is open |

---

## 10. Next.js Frontend Architecture

### 10.1 Critical Implementation Constraints
1. **Leaflet SSR Guard:** Leaflet accesses `window` on import and throws during Next.js SSR. All map components (`BlurredRadiusMap.tsx`, `RevealedPinMap.tsx`) MUST be loaded via:
   ```tsx
   const MysteryMap = dynamic(() => import("@/components/map/MysteryMap"), {
     ssr: false,
     loading: () => <div className="h-56 w-full animate-pulse rounded-xl bg-zinc-900" />,
   });
   ```
2. **Synchronized Countdown Accuracy:** Countdown timer computes `remainingMs = new Date(revealAt).getTime() - (Date.now() + serverClockOffsetMs)` using a `Date` header / `server_time` returned by `/api/squad/{room_code}` so client clock skew never triggers early or late reveals.
3. **Mobile-First + Split-Screen Demo Support:** Primary container uses max-width `440px` centered mobile shell on mobile/standard view, and expands cleanly to a 2-column split layout when the collapsible **MCP Agent Trace Drawer** is toggled open on desktop during video recording.

### 10.2 Key Components (`apps/web/src/components/`)
- `lobby/CreateSquadForm.tsx`: Selects `squad_size`, `slot_time` (2:30–6:30 PM), `budget_tier_inr` (`₹199 / ₹299 / ₹399`), `vibe_tag`, and campus location.
- `lobby/SquadRoster.tsx`: Live presence & payment badges (`Paid`, `Pending`), Veg/Non-Veg split counter.
- `pass/MysteryClueCard.tsx`: Animated countdown + clue pills + blurred Leaflet zone + pre-T-45 Re-Roll CTA.
- `pass/RevealCardFlip.tsx`: Framer Motion `rotateY: 180` 3D card-flip revealing restaurant name, combo breakdown, `qrcode.react` table pass, exact Leaflet pin, and paired Swiggy Scenes event card.
- `demo/PresenterBar.tsx`: Subtle bottom-corner toggle (`Fast-Forward to T-45:00` + `Under the Hood: Live MCP Trace`).
- `demo/McpTraceDrawer.tsx`: Timeline of live MCP calls (`search_restaurants_dineout -> get_available_slots -> get_restaurant_offers -> discover_events`) with latency badges, live/replay tags, and collapsible JSON syntax viewer.

---

## 11. Environment Variables & Deployment Topology

### 11.1 `apps/web/.env.example`
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_ENABLE_DEMO_CONTROLS=true
```

### 11.2 `apps/api/.env.example`
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_JWT_SECRET=your-supabase-jwt-secret

GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash

SWIGGY_MCP_TRANSPORT=streamable_http
SWIGGY_DINEOUT_MCP_URL=https://mcp.swiggy.com/dineout
SWIGGY_SCENES_MCP_URL=https://mcp.swiggy.com/scenes
SWIGGY_MCP_AUTH_TOKEN=your-mcp-token
ENABLE_MCP_REPLAY_FALLBACK=true

MYSTERY_VAULT_KEY=32-byte-base64-aes-key
QR_SIGNING_SECRET=hmac-secret-key
ENABLE_DEMO_STUDENT_BYPASS=true
CORS_ORIGINS=http://localhost:3000
```

### 11.3 Hosting Topology
- **Next.js (`apps/web`):** Vercel (Edge/Node runtime, automatic preview URLs for multi-device testing).
- **FastAPI (`apps/api`):** Render / Railway / Fly.io / Google Cloud Run (async Python container with persistent outbound HTTP/MCP connectivity).
- **Database, Auth & Realtime:** Supabase Cloud (managed PostgreSQL + GoTrue + Realtime WebSockets).

---

## 12. Testing & Verification Strategy

### 12.1 Automated Backend Tests (`pytest`)
1. **Crypto & Anti-Triangulation (`test_crypto_and_jitter.py`):**
   - Verify AES-GCM encrypt/decrypt round-trip fidelity.
   - Run 1,000 Monte Carlo iterations on `jitter_coordinates(lat, lng)` asserting true venue is always within `radius_meters` (950m) and center offset is strictly between `350m` and `650m`.
   - Verify HMAC QR signature tamper detection.
2. **Clue Sanitizer (`test_sanitizer.py`):**
   - Assert clues containing restaurant name, brand fragments, or street names are scrubbed or rejected.
3. **State Machine & Guardrails (`test_state_machine.py`):**
   - Assert `POST /reroll` and `POST /cancel` return `409 POST_REVEAL_LOCKED` after `T-45:00`.
   - Assert 15-minute `PAYMENT_HOLD` expiration releases slot cleanly.
   - Assert re-roll excludes previous `matched_venue_id`.

### 12.2 End-to-End & Demo Verification Checklist
- [ ] **Multi-Tab Realtime Test:** Open `/room/MYST-XXXX` in 3 browser windows; join, toggle `Veg`/`Non-Veg`, pay shares, and confirm < 500ms UI sync.
- [ ] **Zero-Spoiler Network Audit:** Inspect DevTools Network response of `GET /api/squad/{room_code}` while `is_revealed: false` and verify zero restaurant identifiers appear.
- [ ] **MCP Live + Fallback Check:** Trigger `Find Mystery Table` and verify `MCP_TRACE_LOG` records `search_restaurants_dineout`, `get_available_slots`, and `get_restaurant_offers`.
- [ ] **T-45 Fast-Forward & Scenes Pairing:** Click `Fast-Forward to T-45:00` and verify `discover_events` executes, QR pass renders, Leaflet transitions from circle to pin, and all 3 browser windows flip cards simultaneously.
