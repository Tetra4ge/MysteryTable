<div align="center">

<img src="./Images/1.png" alt="Swiggy MysteryTable — Landing Page Hero and Live Mystery Pass Preview" width="100%" />

# Swiggy MysteryTable

### Airline-Style Opaque Yield Management for College Group Dining on Swiggy Dineout & Scenes

**Built for Swiggy Food for Thought 2.0 Hackathon**

[![Status](https://img.shields.io/badge/Status-Production-E86A28?style=for-the-badge)](#)
[![License](https://img.shields.io/badge/License-Apache_2.0-orange?style=for-the-badge&logo=apache)](./LICENSE)
[![Event](https://img.shields.io/badge/Hackathon-Swiggy_Food_for_Thought_2.0-FC8019?style=for-the-badge&logo=swiggy&logoColor=white)](#)
[![Evaluation](https://img.shields.io/badge/Scoring-70%25_Business_%7C_30%25_Prototype-059669?style=for-the-badge)](#judging--evaluation-alignment)

</div>

---

## Table of Contents

- [Overview & Core Insight](#overview--core-insight)
- [Screenshots](#screenshots)
- [Why "Opaque Mystery" Works](#why-opaque-mystery-works)
- [Three-Sided Value Loop](#three-sided-value-loop)
- [End-to-End User Journey](#end-to-end-user-journey)
- [System Architecture](#system-architecture)
- [Live Swiggy MCP Agent Pipeline](#live-swiggy-mcp-agent-pipeline)
- [Booking Lifecycle & Anti-Spoiler Guardrails](#booking-lifecycle--anti-spoiler-guardrails)
- [Data Model](#data-model)
- [Campus Coverage & Replay Snapshots](#campus-coverage--replay-snapshots)
- [API Reference](#api-reference)
- [Tech Stack](#tech-stack)
- [Running Locally (All Services)](#running-locally-all-services)
- [Deployment (Render + Vercel)](#deployment-render--vercel)
- [Unit Economics & RevPASH Impact](#unit-economics--revpash-impact)
- [Demo Mode & MCP Trace Drawer](#demo-mode--mcp-trace-drawer)
- [Repository Structure](#repository-structure)
- [Judging & Evaluation Alignment](#judging--evaluation-alignment)
- [License](#license)

---

## Overview & Core Insight

**Swiggy MysteryTable** brings airline- and hotel-style **opaque yield pricing** (similar to Priceline Express Deals and Hotwire) to college group dining on **Swiggy Dineout** and **Swiggy Scenes**.

### The Campus vs. Restaurant Mismatch

| Side of Marketplace | Current Friction | MysteryTable Unlock |
| :--- | :--- | :--- |
| **College Students** | High **Swiggy Food** frequency, very low **Dineout** adoption due to bill anxiety, split friction, and unpredictable ₹450+ per-head dine-in tabs | Fixed, prepaid, all-inclusive per-head passes (**₹199 / ₹299 / ₹399**) for squads of 2–8 with zero post-meal bill splitting |
| **Campus Cafes & Restaurants** | Sit **~70% empty** on weekday afternoons (**2:30 PM – 6:30 PM**), yet cannot slash public Dineout discounts without diluting brand equity | Quietly fill off-peak seats via **verified student-only** fixed tasting combos where the restaurant name stays hidden until **T-45 minutes** |
| **Swiggy Ecosystem** | Food-only campus cohorts rarely graduate into Dineout & Scenes multi-product users | Turns afternoon food cravings into a **Dineout + Scenes** social ritual, lifting AOV from ~₹180 solo delivery to **₹800–₹1,200** group dining |

---

## Screenshots

| All-Inclusive Meal Tiers | Squad Lobby |
| :---: | :---: |
| <img src="./Images/2.png" alt="All-Inclusive Meal Tiers" width="100%" /> | <img src="./Images/3.png" alt="Squad Lobby" width="100%" /> |
| <sub>Fixed ₹199 / ₹299 / ₹399 tiers with Veg &amp; Non-Veg breakdowns and included beverages.</sub> | <sub>Create a squad room (campus hub, slot, size, dietary, tariff, vibe) or join by invite code.</sub> |

| Live Squad Room &amp; Voting | Per-Head Pass Checkout |
| :---: | :---: |
| <img src="./Images/4.png" alt="Live Squad Room and Voting" width="100%" /> | <img src="./Images/5.png" alt="Per-Head Pass Checkout Modal" width="100%" /> |
| <sub>4-step progress rail, live member roster, dietary/vibe voting, and Swiggy MCP match trigger.</sub> | <sub>Fixed ₹399 share (demo checkout), meal allocation, and ₹359 (90%) pre-reveal DineCash refund math.</sub> |

| Locked Countdown &amp; Blurred Zone | T-45 Reveal, QR Pass &amp; Scenes Pairing |
| :---: | :---: |
| <img src="./Images/6.png" alt="Locked Mystery Countdown and Blurred Map Zone" width="100%" /> | <img src="./Images/7.png" alt="T-45 Unveiled Venue, QR Pass, and Swiggy Scenes Pairing" width="100%" /> |
| <sub>Live countdown to T-45, sanitized clues, jittered Leaflet radius zone, Re-Roll &amp; Cancel guardrails, and Time-Warp bar.</sub> | <sub>Decrypted venue reveal, exact pin with Google Maps directions, HMAC-signed check-in QR, and paired Swiggy Scenes event.</sub> |

---

## Why "Opaque Mystery" Works

If a popular cafe within 5 km of a campus publicly lists a ₹450 meal combo for ₹199 on Swiggy Dineout, full-price evening and weekend diners stop paying full price.

**MysteryTable prevents price cannibalization through three layers of opacity:**

1. **T-45 Minute Identity Mask:** Venue name, exact address, and Google Maps pin remain encrypted behind a `mystery_token` until **45 minutes prior** to the reservation slot.
2. **Campus-Gated Eligibility:** Available exclusively to verified college students during low-utilization weekday afternoon windows (**2:30 PM – 6:30 PM**).
3. **Curated Clues Without Spoilers:** Students receive trust signals upfront—distance radius (`≤ 5 km`), rating floor (`≥ 4.2★`), vibe tag, and culinary hints—without exposing the venue.

---

## Three-Sided Value Loop

```mermaid
flowchart LR
    subgraph Students["College Squads (2-8 Friends)"]
        S1["No Bill Anxiety (₹199 / ₹299 / ₹399 All-Incl.)"]
        S2["Gamified T-45 Card-Flip Reveal"]
        S3["Bundled Evening Hangout via Scenes"]
    end

    subgraph Partners["Partner Cafes & Restaurants"]
        P1["Fills 70% Empty Afternoon Hours (2:30-6:30 PM)"]
        P2["Prepaid Headcount & Fixed-Menu Kitchen Prep"]
        P3["Zero Public Brand or Margin Dilution"]
    end

    subgraph Swiggy["Swiggy Ecosystem"]
        W1["Converts Food-Only Students to Dineout + Scenes"]
        W2["Lifts Table AOV (₹800-₹1,200 vs ₹180 Solo)"]
        W3["Drives Afternoon RevPASH & Cross-Sell Retention"]
    end

    Students -->|"Prepaid Squad Demand"| Partners
    Partners -->|"Surplus Off-Peak Capacity + Combos"| Swiggy
    Swiggy -->|"Opaque Yield Match + Scenes Pairing"| Students
```

---

## End-to-End User Journey

1. **Squad Lobby Creation:** A verified student creates a shareable room code (2–8 friends), selects a campus hub (or creates/shares a custom hub), weekday afternoon slot (e.g., `Tomorrow, 4:00 PM`), fixed all-inclusive budget tier (`₹199`, `₹299`, or `₹399`), dietary preference (`Veg` / `Non-Veg`), and atmosphere (`Chill Aesthetic Cafe`, `Boardgame & Coffee Spot`, or `Rooftop Hangout`).
2. **Autonomous Yield Matching:** FastAPI queries **Swiggy Dineout MCP** for live off-peak slots and restaurant details within campus radius, synthesizes fixed Veg/Non-Veg combos with Gemini 2.5 Flash, and seals the matched venue behind an **AES-256-GCM** encrypted payload and `mystery_token`.
3. **Locked Pass & Countdown:** Each friend locks their fixed per-head share inside the realtime squad lobby (*demo pass checkout simulation — no real UPI charge*). The room shows per-member payment status, sanitized clues, and a ~950m jittered radius zone.
4. **T-45 Minute Unveil + Scenes Pairing:** Exactly 45 minutes before the slot, a synchronized **Framer Motion card-flip reveal** unlocks across every squad member's screen—revealing the venue name, exact Leaflet map pin with Google Maps directions, **HMAC-SHA256** signed QR pass, fixed combo breakdown, and a paired **Swiggy Scenes** event.
5. **Host QR Check-In Verification:** On arrival, the embedded **Café Host Check-In** scanner submits the signed QR payload to `POST /api/reveals/{room_code}/check-in`, verifies the HMAC signature and room code server-side, rejects tampered codes, and transitions the table to `CHECKED_IN`.

```mermaid
sequenceDiagram
    autonumber
    actor Host as Squad Host
    actor Friends as Squad Members (Realtime)
    participant App as Next.js Dashboard
    participant API as FastAPI + LLM Agent
    participant Dineout as Swiggy Dineout MCP
    participant Scenes as Swiggy Scenes MCP

    Host->>App: Create room (4 ppl, 4:00 PM, ₹299 tier, 2V/2NV, Vibe)
    Friends->>App: Join via room code & vote on vibe/dietary split
    App->>API: POST /api/squads/{room_code}/match

    par Autonomous Yield Scan
        API->>Dineout: search_restaurants_dineout(lat, lng, radius<=5km)
        Dineout-->>API: Candidate venues (rating >= 4.2★)
        API->>Dineout: get_available_slots(venue_ids, afternoon_window)
        API->>Dineout: get_restaurant_details(venue_ids)
    end

    API->>API: Score yield, synthesize combo, seal AES-256-GCM mystery_token
    API-->>App: Return sealed clues + jittered ~950m zone (venue masked)
    Host->>App: POST /api/squads/{room_code}/lock-pass (demo UPI)
    Friends->>App: Lock shares within 15-min hold window
    App-->>Friends: Mystery Pass Locked + HMAC QR Signature + Countdown

    Note over App,API: T-45 Minutes Reached (or Presenter Fast-Forward Triggered)

    API->>Scenes: discover_events(venue_lat, venue_lng, on_date)
    Scenes-->>API: Nearby Swiggy Scenes event pairing
    API-->>App: Decrypt payload -> Venue + QR Pass + Combo + Scenes Event
    App-->>Host: Synchronized Card-Flip Reveal + Exact Pin Drop
    App-->>Friends: Synchronized Card-Flip Reveal + Exact Pin Drop
    App->>API: POST /api/reveals/{room_code}/check-in (verify HMAC QR)
    API-->>App: CHECKED_IN (table confirmed)
```

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (Next.js 16 + TypeScript)"]
        UI["Landing, Lobby & Squad Room UI\n(Tailwind CSS v4 + Framer Motion + Lenis)"]
        Map["Blurred Radius -> Exact Pin\n(Leaflet Maps)"]
        QR["HMAC QR Pass & Host Check-In\n(qrcode.react)"]
        Trace["Collapsible Drawer:\nUnder the Hood MCP Agent Trace"]
        Sim["Presenter Control:\nFast-Forward to T-45:00"]
    end

    subgraph Sync["Auth, Realtime & Database (Supabase)"]
        RT["Supabase Auth & Realtime\n(Campus Gate, Room State, Votes, Sync Reveal)"]
        DB[("Supabase PostgreSQL\n5 Tables + RLS + Audit Traces")]
    end

    subgraph Backend["Orchestration Backend (FastAPI + Python 3.11)"]
        API["REST Routers\n/health | /auth/* | /api/squads/* | /api/reveals/* | /api/mcp-trace/*"]
        LLM["Combo & Clue Synthesizer\n(Gemini 2.5 Flash)"]
        MCPClient["Official MCP Python SDK\n(Streamable HTTP + Replay Snapshots)"]
        Crypto["Mystery Vault & QR Signing\n(AES-256-GCM + HMAC-SHA256)"]
    end

    subgraph SwiggyMCP["Live Swiggy MCP Servers"]
        DineoutMCP["Swiggy Dineout MCP\n- search_restaurants_dineout\n- get_available_slots\n- get_restaurant_details"]
        ScenesMCP["Swiggy Scenes MCP\n- discover_events"]
    end

    UI <-->|"Live Room Sync"| RT
    UI --> API
    Sim -->|"Trigger T-45"| API
    API --> LLM
    API --> Crypto
    API --> DB
    LLM <--> MCPClient
    MCPClient <--> DineoutMCP
    MCPClient <--> ScenesMCP
    API -->|"Structured Tool JSON"| Trace
    API -->|"Pin + QR + Scenes"| Map
    API --> QR
```

---

## Live Swiggy MCP Agent Pipeline

MysteryTable runs an observable agent pipeline powered by the **Model Context Protocol (MCP)** over Streamable HTTP, with captured live JSON replay snapshots enabled as fallback (`ENABLE_MCP_REPLAY_FALLBACK=true`) so demos stay resilient if OAuth tokens expire:

```mermaid
flowchart LR
    Input["Squad Input\n2-8 Friends | ₹199-₹399/head\nVeg / Non-Veg | Slot | Vibe"]
    --> Router["Yield Matcher & Guardrails\n(radius <=5km, optional 6.5km retry)"]

    Router --> T1["1. search_restaurants_dineout\nCampus Coords + >=4.2★"]
    T1 --> T2["2. get_available_slots\nFilter 2:30 PM - 6:30 PM"]
    T2 --> T3["3. get_restaurant_details\nMetadata & Deal Context"]
    T3 --> Synth["Gemini 2.5 Flash Synthesizer\n- Build Veg/NV Fixed Combo\n- Strip Venue Name & Street Tokens\n- Generate Non-Spoiler Clues"]
    Synth --> Seal["AES-256-GCM Seal (mystery_token)\n+ Log Full Trace to mcp_trace_logs"]
    Seal -->|"At T-45 Mins"| T4["4. discover_events (Scenes MCP)\nPair Nearby Evening Event"]
```

---

## Booking Lifecycle & Anti-Spoiler Guardrails

To address **post-reveal cancellations** and **partial squad drop-offs**, MysteryTable enforces deterministic state transitions:

```mermaid
stateDiagram-v2
    [*] --> LOBBY_OPEN: Host creates squad room
    LOBBY_OPEN --> YIELD_MATCHED: Match venue & seal AES-256-GCM payload
    YIELD_MATCHED --> PAYMENT_HOLD: First member locks share (15-min hold timer)

    PAYMENT_HOLD --> LOBBY_OPEN: Hold expires or host releases (refunds paid)
    PAYMENT_HOLD --> MYSTERY_LOCKED: All paid (or host resizes to paid >= 2)

    MYSTERY_LOCKED --> MYSTERY_LOCKED: 1 Free Monthly Re-Roll (pre-T-45)
    MYSTERY_LOCKED --> CANCELLED_DINECASH: Cancel -> 90% Swiggy DineCash (2-step confirm)

    MYSTERY_LOCKED --> UNVEILED_T45: Clock hits T-45:00 (Decrypt + Pin + QR + Scenes)
    UNVEILED_T45 --> CHECKED_IN: Host scans QR (HMAC verified)
    CHECKED_IN --> [*]
```

### Operational Guardrails Built Into Product & Code
- **Non-Refundable After T-45:** Once unveiled at T-45 (`is_revealed = true`), Re-Roll and cancellation are blocked server-side (`POST_REVEAL_LOCKED`) to protect partner kitchen prep.
- **1 Free Monthly Re-Roll Token (Pre-Reveal):** Swaps to a new café excluding previously matched venues, keeping everyone's paid status intact.
- **90% Closed-Loop DineCash Cancellation (Pre-Reveal):** Two-step confirmation popover showing exact rupee math (e.g., `₹269` back on `₹299`), crediting every paid member's `student_profiles.dinecash_balance_inr`.
- **15-Minute Partial Payment Hold:** Prevents unpaid teammates from blocking inventory indefinitely; hosts can **Lock for Paid Count** (`>= 2`) or **Release Table**, and expired holds auto-refund back to `LOBBY_OPEN`.
- **HMAC-Signed QR Verification:** `POST /api/reveals/{room_code}/check-in` validates both the HMAC-SHA256 signature and canonical room code, rejecting tampered or cross-room passes.

---

## Data Model

The PostgreSQL schema in [`supabase/schema.sql`](./supabase/schema.sql) defines **5 tables** with Row-Level Security (RLS) and Supabase Realtime publications:

```mermaid
erDiagram
    student_profiles ||--o{ squad_rooms : hosts
    squad_rooms ||--|{ squad_members : contains
    student_profiles ||--o{ squad_members : joins
    squad_rooms ||--|| mystery_matches : seals
    squad_rooms ||--|{ mcp_trace_logs : records

    student_profiles {
        uuid id PK
        string email
        string display_name
        string campus_id
        boolean is_verified
        int monthly_rerolls_remaining
        int dinecash_balance_inr
    }

    squad_rooms {
        uuid id PK
        string room_code UK
        uuid host_id FK
        string campus_id
        int squad_size
        int budget_tier_inr
        string vibe_tag
        datetime slot_time
        datetime hold_expires_at
        string status
    }

    squad_members {
        uuid id PK
        uuid room_id FK
        uuid user_id FK
        string dietary_pref
        string vibe_vote
        string payment_status
        int paid_amount_inr
        datetime paid_at
    }

    mystery_matches {
        uuid id PK
        uuid room_id FK
        string mystery_token
        string matched_venue_id
        string encrypted_venue_payload
        json public_clues
        json blurred_zone
        string qr_signature
        json scenes_event_payload
        datetime reveal_at
        boolean is_revealed
    }

    mcp_trace_logs {
        uuid trace_id PK
        uuid room_id FK
        int step_index
        string mcp_server
        string tool_name
        json request_payload
        json response_payload
        int latency_ms
        boolean is_cached_replay
    }
```

---

## Campus Coverage & Replay Snapshots

MysteryTable ships with **9 built-in campus hubs across 5 cities** (plus custom hub creation & shareable invite links), backed by **12 live-captured Swiggy Dineout & Scenes replay snapshots** in `backend/data/mcp_snapshots/`:

| City | Campus Hubs | Paired Live MCP Snapshots |
| :--- | :--- | :--- |
| **Bengaluru** | `Koramangala / Indiranagar`, `HSR / Bellandur` | `dineout_blr_koramangala.json`, `scenes_blr_koramangala.json` |
| **Coimbatore** | `Peelamedu / Hope College`, `RS Puram / Race Course` | `dineout_cbe_peelamedu.json`, `scenes_cbe_peelamedu.json`, `dineout_cbe_rspuram.json`, `scenes_cbe_rspuram.json` |
| **Hyderabad** | `Gachibowli / Madhapur`, `Jubilee / Banjara Hills` | `dineout_hyd_gachibowli.json`, `scenes_hyd_gachibowli.json`, `dineout_hyd_jubileehills.json`, `scenes_hyd_jubileehills.json` |
| **Erode** | `Brough Road / Central Erode`, `Perundurai Rd / Thindal` | `dineout_erd_broughroad.json`, `scenes_erd_broughroad.json` |
| **Delhi** | `North Campus` | Live MCP query / nearest fallback |

---

## API Reference

| Method | Endpoint | Purpose |
| :---: | :--- | :--- |
| `GET` | `/health` | Service, Supabase DB (`squad_rooms` probe), MCP & Gemini config health |
| `GET` | `/auth/hubs` | List built-in campus hubs and city coordinates |
| `GET` / `PATCH` | `/auth/me` | Fetch or update verified student profile & campus hub |
| `GET` | `/api/squads/{room_code}` | Fetch zero-spoiler squad room state (decrypts only post-T-45) |
| `POST` | `/api/squads/{room_code}/match` | Run Swiggy Dineout MCP match, combo synthesis & AES-256-GCM sealing |
| `POST` | `/api/squads/{room_code}/lock-pass` | Lock caller's per-head share (*demo checkout*), start hold or lock pass |
| `POST` | `/api/squads/{room_code}/resize` | Host resizes held table down to paid members (`>= 2`) |
| `POST` | `/api/squads/{room_code}/release` | Host releases payment hold and refunds paid shares |
| `POST` | `/api/squads/{room_code}/reroll` | Spend 1 monthly Re-Roll Token pre-T-45 (excludes prior venue) |
| `POST` | `/api/squads/{room_code}/cancel` | Cancel pre-T-45 and credit 90% of paid shares to Swiggy DineCash |
| `GET` | `/api/reveals/{room_code}/status` | Server-synced T-45 countdown or idempotent reveal trigger |
| `POST` | `/api/reveals/{room_code}/demo-fast-forward` | Presenter simulator: jump clock to T-45:00 and pair Swiggy Scenes |
| `POST` | `/api/reveals/{room_code}/check-in` | Verify HMAC-SHA256 QR payload and mark room `CHECKED_IN` |
| `GET` | `/api/mcp-trace/{room_code}` | Ordered Swiggy MCP call log & sealed-vs-exposed redaction diff |

---

## Tech Stack

<div align="center">

[![Tech Stack Icons](https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,py,fastapi,supabase,postgres&perline=8)](https://skillicons.dev)

</div>

### Frontend (`dashboard/`)
[![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Lenis](https://img.shields.io/badge/Lenis_Scroll-111114?style=for-the-badge)](#)
[![Leaflet](https://img.shields.io/badge/Leaflet_Maps-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![QR Code](https://img.shields.io/badge/qrcode.react-111827?style=for-the-badge&logo=qr-code&logoColor=white)](#)

### Backend, Security & Testing (`backend/`, `supabase/`, `e2e/`)
[![Python](https://img.shields.io/badge/Python_3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![uv](https://img.shields.io/badge/uv-DE5FE9?style=for-the-badge&logo=astral&logoColor=white)](https://docs.astral.sh/uv/)
[![Supabase](https://img.shields.io/badge/Supabase_Auth_%26_Realtime-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Playwright](https://img.shields.io/badge/Playwright_E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)

### AI Orchestration & Swiggy MCP Layer
[![Model Context Protocol](https://img.shields.io/badge/MCP_Python_SDK-111827?style=for-the-badge&logo=anthropic&logoColor=white)](https://modelcontextprotocol.io/)
[![Google Gemini](https://img.shields.io/badge/Gemini_2.5_Flash-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Swiggy Dineout MCP](https://img.shields.io/badge/Swiggy_Dineout_MCP-FC8019?style=for-the-badge&logo=swiggy&logoColor=white)](#live-swiggy-mcp-agent-pipeline)
[![Swiggy Scenes MCP](https://img.shields.io/badge/Swiggy_Scenes_MCP-7C3AED?style=for-the-badge&logo=swiggy&logoColor=white)](#live-swiggy-mcp-agent-pipeline)

---

## Running Locally (All Services)

### Prerequisites
- **Node.js** `>= 20.x` and `npm`
- **Python** `>= 3.11` and [`uv`](https://docs.astral.sh/uv/)
- A **Supabase** project (with Data API enabled)
- A **Google Gemini API Key** (`gemini-2.5-flash`)

### 1. Database Setup (`supabase/`)
1. Open your Supabase project's **SQL Editor**.
2. Paste and run [`supabase/schema.sql`](./supabase/schema.sql) to create all 5 tables, triggers, RLS policies, RPCs, and Realtime publications.
3. From **Project Settings -> API Keys / JWT Keys**, copy your Project URL, Anon/Publishable Key, Service Role/Secret Key, and JWT Secret.

### 2. Backend Service (`backend/` — FastAPI + `uv`)
```bash
cd backend
cp .env.example .env   # Fill SUPABASE_*, GEMINI_API_KEY, and vault secrets
uv sync
uv run python scripts/seed_test_students.py --clean-rooms   # Optional: seed clean Student A / B peers
uv run uvicorn main:app --reload --port 8000
```

Generate fresh `MYSTERY_VAULT_KEY` (32-byte base64 AES-256-GCM) and `QR_SIGNING_SECRET` (HMAC-SHA256) values for `backend/.env`:
```bash
python3 -c "import base64, os, secrets; print('MYSTERY_VAULT_KEY=' + base64.urlsafe_b64encode(os.urandom(32)).decode()); print('QR_SIGNING_SECRET=' + secrets.token_hex(32))"
```

Matching runs on Monday–Thursday slots (set `MATCH_ON_FRIDAY=true` to add Friday). While `ENABLE_DEMO_CONTROLS=true`, any day is allowed so the demo and tests work.

Verify API + Supabase connectivity:
```bash
curl -s http://localhost:8000/health
```

### 3. Frontend Dashboard (`dashboard/` — Next.js 16)
Open a second terminal:
```bash
cd dashboard
cp .env.example .env.local   # Fill NEXT_PUBLIC_SUPABASE_* and NEXT_PUBLIC_API_BASE_URL
npm install
npm run dev -- --port 3000
```

Open `http://localhost:3000` in your browser.

### 4. Running Tests (`pytest` & Playwright `e2e/`)
Backend unit & integration tests (**64 tests**):
```bash
cd backend
uv run pytest -v
```

End-to-end Playwright suite (with both backend on `:8000` and dashboard on `:3000` running):
```bash
cd e2e
npx playwright test --workers=1
```

---

## Deployment (Render + Vercel)

### Backend on Render (`backend/`)
- **Language:** `Python 3`
- **Root Directory:** `backend`
- **Build Command:** `pip install uv && uv sync --frozen --no-dev`
- **Start Command:** `uv run --no-sync uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`
- **Environment Variables:** `APP_ENV=production`, `CORS_ORIGINS=https://<your-frontend>.vercel.app`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MYSTERY_VAULT_KEY`, `QR_SIGNING_SECRET`, `SWIGGY_MCP_TRANSPORT`, `SWIGGY_DINEOUT_MCP_URL`, `SWIGGY_SCENES_MCP_URL`, `SWIGGY_MCP_AUTH_TOKEN`, `ENABLE_MCP_REPLAY_FALLBACK=true`, `ENABLE_DEMO_CONTROLS=true`, `ENABLE_DEMO_STUDENT_BYPASS=true`.

### Frontend on Vercel (`dashboard/`)
- **Root Directory:** `dashboard`
- **Framework Preset:** `Next.js` *(no `vercel.json` SPA rewrite needed—App Router handles refreshes natively)*
- **Environment Variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_BASE_URL=https://<your-render-service>.onrender.com`, `NEXT_PUBLIC_ENABLE_DEMO_CONTROLS=true`.

---

## Unit Economics & RevPASH Impact

MysteryTable frames partner ROI around **RevPASH (Revenue Per Available Seat Hour)**—the hospitality industry benchmark for off-peak seat productivity:

$$\text{RevPASH} = \frac{\text{Total Restaurant Revenue in Window}}{\text{Available Seats} \times \text{Operating Hours}}$$

| Metric | Without MysteryTable (2:30–6:30 PM) | With MysteryTable (4-Student Squad) |
| :--- | :--- | :--- |
| **Afternoon Table Utilization** | ~30% (70% idle capacity) | **+25–40% incremental fill** of dead hours |
| **Order / Table AOV** | ~₹180 solo Swiggy Food delivery | **₹800 – ₹1,200** prepaid group table |
| **Kitchen Prep Efficiency** | Ad-hoc à la carte orders | **Fixed combo batches** (faster turnaround, low waste) |
| **Swiggy Funnel Impact** | Food-only student retention | **Food → Dineout → Scenes** multi-product cross-sell |

---

## Demo Mode & MCP Trace Drawer

To make the **2-minute prototype walkthrough** crisp and verifiable for judges:

1. **Symmetric Demo Logins (`Student A` / `Student B`):** Either peer can create a room and share the code with the other (`--clean-rooms` resets demo rooms cleanly before a presentation).
2. **Presenter Clock Simulator (`Fast-Forward to T-45:00`):** Jumps the live countdown directly to `00:45:00` so judges watch the synchronized card-flip reveal, Leaflet pin drop, HMAC-signed QR pass generation, and Swiggy Scenes pairing trigger across connected sessions in real time.
3. **Café Host Check-In Scanner:** Built directly into the unveiled QR card—test both **Simulate Valid Scan** (`CHECKED_IN`) and **Test Tampered QR** (`400 INVALID_QR_SIGNATURE`).
4. **Under the Hood: Live Swiggy MCP Agent Drawer:** Collapsible side panel displaying ordered tool calls (`search_restaurants_dineout → get_available_slots → get_restaurant_details → discover_events`), latency timings, live vs replay badges, and the sealed-vs-exposed redaction diff.

> **Note:** Pass checkout uses a clearly labeled **demo UPI simulation** (`SWIGGY_UPI` / `SIMULATED_UPI`)—no real UPI charge or `book_table` payment call is executed.

---

## Repository Structure

```text
MysteryTable/
├── backend/              # FastAPI API, Swiggy MCP client, Gemini synthesizer, AES/HMAC vault
│   ├── core/             # Settings, campus hubs, Supabase admin, JWT security
│   ├── data/mcp_snapshots/ # 12 live-captured Dineout & Scenes replay JSON snapshots
│   ├── mcp_client/       # Streamable HTTP MCP connector, preflight, Dineout & Scenes tools
│   ├── routers/          # auth, health, squads, reveals (+ check-in), traces
│   ├── scripts/          # seed_test_students.py (--clean-rooms)
│   ├── services/         # clue_masker, yield_matcher, reveal_guard, trace_logger
│   └── tests/            # 64 pytest unit & integration tests
├── dashboard/            # Next.js 16 App Router frontend (Tailwind v4, Framer Motion, Lenis, Leaflet)
│   ├── app/              # /, /login, /lobby, /squad/[roomCode], /auth/*
│   └── components/       # landing, lobby, checkout, reveal, inspector, hubs, ui
├── e2e/                  # Playwright multi-browser end-to-end test suite
├── supabase/             # schema.sql (5 tables, RLS, Realtime publications)
└── Images/               # Application screenshots (1.png – 7.png)
```

---

## Judging & Evaluation Alignment
- **70% Business Case:** 5-slide PDF anchored in primary campus data, hospitality RevPASH math, and merchant/anti-no-show guardrails.
- **30% Prototype Walkthrough:** 2-minute live video showing realtime multiplayer sync, T-45 unveil, and live Swiggy MCP traces.

| Slide | Title | Must-Have Content |
| :---: | :--- | :--- |
| **1** | **Campus Insight & Validation** | "Food-Rich, Dineout-Poor" campus gap + ~70% empty afternoon cafe capacity + primary survey (`60–100` responses) & 48-hr fake-door CTR metrics |
| **2** | **The Solution: Swiggy MysteryTable** | Opaque yield pricing mechanics, why T-45 reveal protects restaurant margins, and how fixed per-head passes kill group bill anxiety |
| **3** | **User Journey & Swiggy Ecosystem Flow** | 4-step flow (Squad Lobby → MCP Yield Match → Prepaid Pass → T-45 Reveal + Scenes Cross-Sell) + live prototype capture |
| **4** | **Business Impact & Unit Economics** | Before vs. After afternoon **RevPASH**, group AOV (`₹800–₹1,200` vs. `₹180` solo), Dineout/Scenes lift, and take-rate math |
| **5** | **Pilot Roadmap, Cost & Guardrails** | 8-week pilot across 15 partner cafes near 2–3 campuses, repeat squad & merchant retention KPIs, non-refundable + Re-Roll Token / DineCash guardrails |

---

## License

Distributed under the **Apache License 2.0**. See [`LICENSE`](./LICENSE) for more information.
