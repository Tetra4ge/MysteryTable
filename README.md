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
- [Tech Stack](#tech-stack)
- [Running Locally (All Services)](#running-locally-all-services)
- [Unit Economics & RevPASH Impact](#unit-economics--revpash-impact)
- [Demo Mode & MCP Trace Drawer](#demo-mode--mcp-trace-drawer)
- [6-Day Hackathon Execution Plan](#6-day-hackathon-execution-plan)
- [5-Slide Pitch Deck Blueprint](#5-slide-pitch-deck-blueprint)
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

1. **Squad Lobby Creation:** A host creates a shareable squad room (2–8 friends), selects a weekday afternoon slot (e.g., `Today, 4:00 PM`), picks a fixed all-inclusive budget tier (`₹199`, `₹299`, or `₹399`), sets dietary splits (e.g., `2 Veg / 2 Non-Veg`), and votes on a vibe (`Chill Aesthetic Cafe`, `Boardgame & Coffee Spot`, or `Rooftop Hangout`).
2. **Autonomous Yield Matching:** Swiggy's AI agent queries **Swiggy Dineout MCP** for live off-peak slots and active offers within campus radius, maps menu structures into fixed combos, and seals the matched venue behind a `mystery_token`.
3. **Locked Pass & Countdown:** Each friend pays their fixed per-head share upfront inside the realtime squad lobby. The app reveals non-identifying clues (e.g., *"3.2 km from campus • 4.4★ rated • Known for peri-peri platters & cold brews"*).
4. **T-45 Minute Unveil + Scenes Pairing:** Exactly 45 minutes before the slot, a synchronized **Framer Motion card-flip reveal** unlocks across every squad member's screen—showing the restaurant name, exact Map pin, scannable QR table pass, fixed combo breakdown, and a nearby **Swiggy Scenes** evening event (open mic, gig, or screening).

```mermaid
sequenceDiagram
    autonumber
    actor Host as Squad Host
    actor Friends as Squad Members (Realtime)
    participant App as MysteryTable Webapp
    participant API as Backend + LLM Agent
    participant Dineout as Swiggy Dineout MCP
    participant Scenes as Swiggy Scenes MCP

    Host->>App: Create room (4 ppl, 4:00 PM, ₹199 tier, 2V/2NV, Chill Vibe)
    Friends->>App: Join via room code & vote on vibe/dietary split
    App->>API: POST /api/squad/match (squad constraints + campus coords)

    par Autonomous Yield Scan
        API->>Dineout: search_restaurants_dineout(lat, lng, radius<=5km)
        Dineout-->>API: Candidate venues (rating >= 4.2★)
        API->>Dineout: get_available_slots(venue_ids, afternoon_window)
        API->>Dineout: get_restaurant_offers(venue_ids)
    end

    API->>API: Score off-peak yield & synthesize ₹199 combo + mystery_token
    API-->>App: Return sealed clues + radius circle (venue masked)
    Host->>App: Pay ₹199 share
    Friends->>App: Pay ₹199 shares within 15-min hold window
    App-->>Friends: Mystery Pass Locked + Live Countdown Active

    Note over App,API: T-45 Minutes Reached (or Presenter Fast-Forward Triggered)

    API->>Scenes: discover_events(venue_lat, venue_lng, evening_window)
    Scenes-->>API: Nearby Swiggy Scenes event pairing
    API-->>App: Decrypt mystery_token -> Venue + QR Pass + Combo + Scenes Event
    App-->>Host: Synchronized Card-Flip Reveal + Map Pin Drop
    App-->>Friends: Synchronized Card-Flip Reveal + Map Pin Drop
```

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (Next.js + TypeScript)"]
        UI["Squad Lobby & T-45 Reveal UI\n(Tailwind CSS + shadcn/ui + Framer Motion)"]
        Map["Blurred Radius -> Exact Pin\n(Leaflet Maps)"]
        QR["QR Check-In Pass\n(qrcode.react)"]
        Trace["Collapsible Drawer:\nUnder the Hood MCP Agent Trace"]
        Sim["Presenter Control:\nFast-Forward to T-45:00"]
    end

    subgraph Sync["Auth, Realtime & Database (Supabase)"]
        RT["Supabase Auth & Realtime\n(Student Auth, Room State, Votes, Sync Reveal)"]
        DB[("Supabase PostgreSQL\nRooms, Passes, Audit Traces")]
    end

    subgraph Backend["Orchestration Backend (FastAPI + Python)"]
        API["REST Endpoints\n/api/squad/match | /api/squad/reveal | /api/mcp/trace"]
        LLM["LLM Combo Synthesizer & Yield Scorer\n(Gemini 2.5 Flash)"]
        MCPClient["Official MCP Python SDK\n(mcp)"]
        Crypto["Mystery Token Vault\n(Seal Venue Identity Until T-45)"]
    end

    subgraph SwiggyMCP["Live Swiggy MCP Servers"]
        DineoutMCP["Swiggy Dineout MCP\n- search_restaurants_dineout\n- get_available_slots\n- get_restaurant_offers"]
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

Rather than using static mocks, MysteryTable runs an observable agent pipeline powered by the **Model Context Protocol (MCP)** and structured LLM JSON routing:

```mermaid
flowchart LR
    Input["Squad Input\n4 Friends | ₹199/head | 2 Veg, 2 Non-Veg\nAfter 4:00 PM | Chill Aesthetic Cafe"]
    --> Router["LLM Constraint Parser\n(Structured JSON Output)"]

    Router --> T1["1. search_restaurants_dineout\nCampus Coords + <=5km + >=4.2★"]
    T1 --> T2["2. get_available_slots\nFilter 2:30 PM - 6:30 PM"]
    T2 --> T3["3. get_restaurant_offers\nMap Off-Peak Yield Margin"]
    T3 --> Synth["LLM Combo & Clue Synthesizer\n- Build Veg/NV ₹199 Combo\n- Strip Venue Name & Address\n- Generate Non-Spoiler Clues"]
    Synth --> Seal["Seal in mystery_token\n+ Log Full Trace to Drawer"]
    Seal -->|"At T-45 Mins"| T4["4. discover_events (Scenes MCP)\nAttach Nearby Evening Gig / Screening"]
```

---

## Booking Lifecycle & Anti-Spoiler Guardrails

To address **post-reveal cancellations** and **partial squad drop-offs**, MysteryTable enforces deterministic state transitions:

```mermaid
stateDiagram-v2
    [*] --> LobbyOpen: Host creates squad room
    LobbyOpen --> YieldMatched: AI matches off-peak slot & seals mystery_token
    YieldMatched --> PaymentHold: First member pays (15-min lock timer starts)

    PaymentHold --> LobbyOpen: Hold expires & seat released
    PaymentHold --> MysteryLocked: All squad shares prepaid (All-Inclusive)

    MysteryLocked --> ReRolled: 1 Free Monthly Re-Roll Token used (pre-T-45)
    ReRolled --> MysteryLocked: New mystery venue matched
    MysteryLocked --> DineCashRefund: Cancelled -> Closed-loop DineCash (minus fee)

    MysteryLocked --> Unveiled_T45: Clock hits T-45:00 (Venue + Map + QR + Scenes)
    Unveiled_T45 --> CheckedIn: Restaurant scans QR Pass
    Unveiled_T45 --> NoShowForfeit: Prepaid pass non-refundable after T-45
    CheckedIn --> [*]
```

### Operational Guardrails Built Into Product & Pitch
- **Non-Refundable After Lock:** Passes are prepaid and non-refundable once revealed at T-45 to protect partner kitchen prep.
- **1 Free Monthly Re-Roll Token (Pre-Reveal):** Students get one monthly mystery re-roll before reveal—or instant conversion to closed-loop **Swiggy DineCash** minus a small convenience fee.
- **15-Minute Partial Payment Hold:** Prevents 3-of-4 friends from locking inventory indefinitely if a teammate flakes; auto-resizes table or releases hold cleanly.
- **Commute-Aware Filtering:** Prioritizes venues within `≤ 5 km` (or `≤ 20 min` campus transit) so T-45 reveal leaves ample arrival time.

---

## Data Model

```mermaid
erDiagram
    SQUAD_ROOM ||--|{ SQUAD_MEMBER : contains
    SQUAD_ROOM ||--|| MYSTERY_PASS : locks
    SQUAD_ROOM ||--|{ MCP_TRACE_LOG : records
    SQUAD_MEMBER ||--o{ RE_ROLL_LEDGER : uses

    SQUAD_ROOM {
        string room_id PK
        string room_code
        string campus_id
        int squad_size
        int budget_tier_inr
        string vibe_tag
        datetime slot_time
        string status
    }

    SQUAD_MEMBER {
        string member_id PK
        string room_id FK
        string student_handle
        string dietary_pref
        string payment_status
        int paid_amount_inr
    }

    MYSTERY_PASS {
        string pass_id PK
        string room_id FK
        string mystery_token
        string encrypted_venue_payload
        string public_clues_json
        string qr_signature
        datetime reveal_at
        string paired_scenes_event_id
        boolean is_revealed
    }

    MCP_TRACE_LOG {
        string trace_id PK
        string room_id FK
        string mcp_server
        string tool_name
        json request_payload
        json response_payload
        int latency_ms
        datetime created_at
    }

    RE_ROLL_LEDGER {
        string ledger_id PK
        string member_id FK
        string month_key
        int tokens_remaining
    }
```

---

## Tech Stack

<div align="center">

[![Tech Stack Icons](https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,py,fastapi,supabase,postgres&perline=8)](https://skillicons.dev)

</div>

### Frontend (Next.js App)
[![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-000000?style=for-the-badge&logo=shadcnui&logoColor=white)](https://ui.shadcn.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Leaflet](https://img.shields.io/badge/Leaflet_Maps-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![QR Code](https://img.shields.io/badge/qrcode.react-111827?style=for-the-badge&logo=qr-code&logoColor=white)](#)

### Backend, Auth & Database (FastAPI + Supabase)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Supabase](https://img.shields.io/badge/Supabase_Auth_%26_Realtime-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![PostgreSQL](https://img.shields.io/badge/Supabase_PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)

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
uv run uvicorn main:app --reload --port 8000
```

Matching runs on Monday–Thursday slots (set `MATCH_ON_FRIDAY=true` to add Friday). While `ENABLE_DEMO_CONTROLS=true`, any day is allowed so the demo and tests work.

Verify API + Supabase connectivity:
```bash
curl -s http://localhost:8000/health
```

### 3. Frontend Dashboard (`dashboard/` — Next.js)
Open a second terminal:
```bash
cd dashboard
cp .env.example .env.local   # Fill NEXT_PUBLIC_SUPABASE_* and NEXT_PUBLIC_API_BASE_URL
npm install
npm run dev -- --port 3000
```

Open `http://localhost:3000` in your browser.

### 4. Running Tests (`pytest` & Playwright `e2e/`)
Backend unit & integration tests:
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

1. **Presenter Clock Simulator (`Fast-Forward to T-45:00`):** Jumps the live countdown directly to `00:45:00` so judges watch the synchronized card-flip reveal, Leaflet pin drop, QR pass generation, and Scenes pairing trigger across multiple connected squad sessions in real time.
2. **Under the Hood: Live Swiggy MCP Agent Drawer:** A collapsible side/bottom panel displaying live tool invocations (`search_restaurants_dineout → get_available_slots → get_restaurant_offers → discover_events`), latency timings, and structured JSON payloads.

---

## 6-Day Hackathon Execution Plan

```mermaid
flowchart LR
    subgraph P1["Days 1-2 | Dec 16-17: Campus Validation"]
        A1["60-100 Student Survey\n(Food vs Dineout Gap, Bill Anxiety)"]
        A2["48-Hr WhatsApp Fake-Door Test\n(CTR, Squad Rate, Tier Mix)"]
    end

    subgraph P2["Days 2-4 | Dec 18-20: Live MCP Prototype"]
        B1["Dineout & Scenes MCP Wiring\n+ LLM Combo Synthesizer"]
        B2["Realtime Squad Lobby + Map\n+ T-45 Reveal + Trace Drawer"]
    end

    subgraph P3["Days 5-6 | Dec 21-22: Deck & Video"]
        C1["5-Slide Business Case PDF\n(RevPASH, Guardrails, Pilot)"]
        C2["1080p Split-Screen Video\n(Mobile UI + Live MCP Trace)"]
    end

    P1 --> P2 --> P3
```

---

## 5-Slide Pitch Deck Blueprint

### Judging & Evaluation Alignment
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
