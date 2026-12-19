# Product Requirements Document (PRD): Swiggy MysteryTable

**Product:** Swiggy MysteryTable (Swiggy Dineout + Swiggy Scenes Extension)  
**Initiative:** Swiggy Food for Thought 2.0 Hackathon  
**Document Version:** 1.0  
**Last Updated:** December 16, 2026  
**Target Stack:** Next.js (TypeScript) | FastAPI (Python) | Supabase (Auth, Realtime, PostgreSQL) | Gemini 2.5 Flash | Official MCP Python SDK (`mcp`) | Swiggy Dineout & Scenes MCP

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Statement & Strategic Rationale](#2-problem-statement--strategic-rationale)
3. [Goals, Non-Goals & Success Metrics](#3-goals-non-goals--success-metrics)
4. [Target Personas](#4-target-personas)
5. [Core Product Mechanics & Business Rules](#5-core-product-mechanics--business-rules)
6. [Functional Requirements](#6-functional-requirements)
7. [System Architecture & Swiggy MCP Integration](#7-system-architecture--swiggy-mcp-integration)
8. [Backend API Specification](#8-backend-api-specification)
9. [Database Schema & Realtime Channels](#9-database-schema--realtime-channels)
10. [Non-Functional Requirements & Security](#10-non-functional-requirements--security)
11. [UX Flows, Screen Specifications & Edge Cases](#11-ux-flows-screen-specifications--edge-cases)
12. [Unit Economics, RevPASH Model & Pilot Rollout](#12-unit-economics-revpash-model--pilot-rollout)
13. [Risks & Mitigations](#13-risks--mitigations)

---

## 1. Executive Summary

**Swiggy MysteryTable** applies airline- and hotel-style **opaque yield management** (comparable to Priceline Express Deals and Hotwire) to college group dining on **Swiggy Dineout** and **Swiggy Scenes**.

Casual cafes and restaurants within 5 km of college campuses routinely experience **~70% empty seating** during weekday afternoon hours (**2:30 PM – 6:30 PM**). Meanwhile, college students frequently order solo meals on **Swiggy Food** (~₹180 AOV) but avoid sit-down restaurants due to **bill anxiety**, unpredictable final tabs, and awkward post-meal bill splitting.

MysteryTable resolves both sides of this market failure without diluting partner restaurant brand equity:
1. Verified college squads (2–8 friends) create a shared lobby and prepay a **fixed, all-inclusive per-head tier** (`₹199`, `₹299`, or `₹399`).
2. An AI yield-matching agent queries **Swiggy Dineout MCP** in real time to match surplus afternoon table capacity and synthesize tailored Veg / Non-Veg tasting combos.
3. The exact restaurant identity stays encrypted behind a `mystery_token` until **T-45 minutes** prior to the reservation, protecting the merchant's full-price evening/weekend dining rates.
4. At **T-45:00**, every squad member receives a synchronized reveal containing the restaurant name, exact map pin, scannable QR table pass, fixed combo breakdown, and a contextual nearby **Swiggy Scenes** evening event.

---

## 2. Problem Statement & Strategic Rationale

### 2.1 User Problem (College Students)
- **Bill Anxiety & Split Friction:** A 10–15% Dineout discount does not eliminate uncertainty around taxes, service charges, beverages, and uneven group consumption.
- **Weekday Afternoon Dead Zone:** After afternoon labs and classes (post-3:30 PM), students have 2–3 hours of unstructured free time with low-engagement social options.
- **High Food Frequency, Low Dineout Penetration:** Students are Swiggy's highest-frequency delivery cohort early in their lifecycle, yet rarely convert into multi-product Dineout or Scenes users.

### 2.2 Merchant Problem (Campus-Adjacent Restaurants & Cafes)
- **Perishable Afternoon Inventory:** An empty cafe table between 2:30 PM and 6:30 PM represents permanently lost **RevPASH (Revenue Per Available Seat Hour)** while rent, staff, and kitchen prep remain fixed costs.
- **Brand Cannibalization Risk:** Publicly listing a ₹450 combo at ₹199 on Dineout trains full-price dinner and weekend guests to expect steep discounts.
- **Operational Overhead of Group Walk-ins:** Large student groups ordering à la carte slow down kitchen throughput and occupy tables with low per-seat spend.

### 2.3 Swiggy Strategic Opportunity
- Converts **Swiggy Food-only** campus users into **Dineout + Scenes** multi-product users early in their spending lifecycle.
- Elevates per-transaction value from ~₹180 solo food orders to **₹800 – ₹1,200** prepaid group table AOV (4-student table).
- Creates a repeatable campus social loop connecting afternoon dining (**Dineout**) to evening experiences (**Scenes**).

---

## 3. Goals, Non-Goals & Success Metrics

### 3.1 Product Goals
1. Eliminate post-meal group bill anxiety through fixed, all-inclusive prepaid per-head passes.
2. Fill off-peak weekday afternoon restaurant inventory (2:30 PM – 6:30 PM) without exposing discounted pricing publicly.
3. Drive cross-product discovery from afternoon Dineout bookings into evening Swiggy Scenes events.
4. Deliver a live, observable **MCP-powered** prototype demonstrating real-time multiplayer sync, T-45 reveal mechanics, and live Swiggy MCP tool traces.

### 3.2 Non-Goals (Hackathon / V1 Scope)
- **Peak Dining Hours:** Friday/Saturday/Sunday dinner slots (7:30 PM – 11:00 PM) are explicitly excluded to prevent cannibalizing full-price demand.
- **Custom À La Carte Ordering:** MysteryTable passes cover fixed curated combos only; add-on drinks/desserts outside the pass are billed separately at standard menu price.
- **Real Payment Gateway Integration (Hackathon Prototype):** Prototype uses a simulated prepaid lock workflow backed by Supabase state transitions rather than live Razorpay/UPI settlement.
- **Open Non-Student Access:** Public non-student accounts cannot access MysteryTable inventory.

### 3.3 Success Metrics (KPIs)

| Category | Metric | Target / Benchmark | Measurement Window |
| :--- | :--- | :--- | :--- |
| **Primary Validation (Campus)** | Survey sample size | 60 – 100 students | Days 1–2 |
| **Primary Validation (Campus)** | Fake-door WhatsApp CTR & squad formation intent | Track CTR %, squad conversion %, tier mix | 48-hour test |
| **Student Funnel** | Squad Lock Completion Rate (Lobby -> Prepaid Lock) | >= 65% of matched lobbies | 8-week pilot |
| **Student Retention** | Repeat Squad Rate (2+ bookings in 30 days) | >= 35% of active squads | 8-week pilot |
| **Cross-Sell Lift** | Scenes Event Click-Through / Attach Rate at T-45 | >= 20% of revealed passes | 8-week pilot |
| **Merchant Yield** | Incremental Afternoon Utilization & RevPASH Lift | +25% to +40% off-peak seat fill | 8-week pilot |
| **Merchant Retention** | Partner Cafe Month-2 Renewal Rate | >= 80% of onboarded cafes | 8-week pilot |
| **Guardrail** | Post-Reveal No-Show / Cancellation Rate | <= 5% of locked passes | Ongoing |

---

## 4. Target Personas

### Persona A: The Squad Organizer ("Aarav", 20, B.Tech Junior)
- **Behavior:** Orders on Swiggy Food 4–5x/week; hangs out with 3–5 hostel/department friends after 3:30 PM labs.
- **Pain Points:** Tired of arguing over where to go and chasing friends on UPI Splitwise after eating.
- **Needs:** One-tap room link to share on WhatsApp, clear budget cap (`₹199` all-in), guaranteed minimum quality (`>= 4.2★`).

### Persona B: The Budget-Conscious Squad Member ("Meera", 19, Sophomore)
- **Behavior:** Vegetarian, strictly caps casual weekday outings at ₹200–₹250.
- **Pain Points:** Ends up paying ₹400+ when splitting non-veg platters equally with friends.
- **Needs:** Explicit dietary split (`Veg` vs `Non-Veg`) baked into her fixed prepaid pass before arriving.

### Persona C: Campus Cafe Partner ("Rohan", Owner of a 40-seat Cafe 2.8 km from Campus)
- **Behavior:** Busy 7:00 PM – 10:30 PM and weekends, but only 8–12 seats filled between 2:30 PM and 6:30 PM on Mon–Thu.
- **Pain Points:** Staff sits idle; raw ingredients prep goes underutilized; refuses public 50% off Dineout promos that hurt brand positioning.
- **Needs:** Guaranteed prepaid headcount, pre-set kitchen combos for fast prep, and strict venue anonymity until T-45 minutes.

---

## 5. Core Product Mechanics & Business Rules

### 5.1 Opaque Yield Window & Eligibility Rules
- **Eligible Days & Hours:** Monday–Thursday (configurable to Friday), **2:30 PM – 6:30 PM** slot start times.
- **Campus Gating:** Account must hold a verified student status (college `.edu` / `.ac.in` email verification or campus ID flow via Supabase Auth).
- **Quality & Proximity Floors:**
  - Minimum restaurant rating: **>= 4.2★**.
  - Distance radius: **<= 5.0 km** from campus centroid (with **commute-aware prioritization** of <= 20 min transit so T-45 reveal gives comfortable travel margin; configurable T-60 reveal threshold for venues > 3.5 km).

### 5.2 Fixed All-Inclusive Pricing Tiers
All prices displayed to students are **100% all-inclusive (base combo + GST + applicable taxes/fees)** to guarantee zero bill shock at check-in:

| Tier | Per-Head Price (All-Incl.) | Typical 4-Person Table Value | Illustrative Combo Structure |
| :--- | :--- | :--- | :--- |
| **Tier 1: Chill Byte** | **₹199** | ₹796 | 1 signature snack/starter/bowl + 1 craft beverage per person |
| **Tier 2: Squad Feast** | **₹299** | ₹1,196 | 1 main/platter share + 1 side + 1 cold brew/shake per person |
| **Tier 3: Rooftop Social** | **₹399** | ₹1,596 | Multi-course tasting platter + beverage + dessert share |

### 5.3 Dietary Split & Vibe Tags
- **Squad Size:** Minimum **2**, Maximum **8** members.
- **Dietary Allocation:** Per-member selection of `VEG` or `NON_VEG` (aggregated into squad split, e.g., `2 Veg / 2 Non-Veg`).
- **Vibe Tags (Majority / Host Override):**
  - `Chill Aesthetic Cafe`
  - `Boardgame & Coffee Spot`
  - `Rooftop Hangout`

### 5.4 T-45 Minute Reveal & Mystery Token Rules
- **Before T-45:00:** Clients receive ONLY:
  - `mystery_token` (opaque signed ID)
  - Public clues: approximate distance (e.g., `3.2 km from campus`), rating (`4.4★`), vibe match, 2–3 culinary hint tags (e.g., *"Known for peri-peri platters & cold brews"*), and a **blurred radius circle** centered around a jittered anchor.
- **At T-45:00 (or Presenter Fast-Forward Trigger):**
  - Backend verifies reveal eligibility (`now >= reveal_at` or authorized demo fast-forward), decrypts venue payload, invokes **Swiggy Scenes MCP** (`discover_events`) around the venue coordinates for the evening window (6:00 PM – 10:30 PM), and broadcasts the reveal state to all room members via Supabase Realtime.

### 5.5 Anti-Spoiler, Cancellation & Partial-Payment Guardrails
1. **15-Minute Partial Payment Hold:** Once the first squad member pays, a 15-minute lock countdown begins for remaining members. If all members do not pay within 15 minutes:
   - Host can **resize squad** to paid count (if >= 2 and merchant capacity fits) OR
   - Hold expires cleanly and pending payments auto-refund, releasing the table slot.
2. **Prepaid Non-Refundable Lock:** Once all shares are paid, the pass is locked. After **T-45 reveal**, passes are strictly **non-refundable** to prevent "cherry-picking & cancelling" after seeing the venue name.
3. **1 Free Monthly Re-Roll Token (Pre-T-45 Only):** Prior to T-45 reveal, a squad may spend 1 Re-Roll Token (1 free per user per calendar month) to re-run yield matching and swap to a different mystery venue.
4. **DineCash Conversion Fallback (Pre-T-45 Only):** If a student must cancel prior to T-45 and has no Re-Roll Token (or prefers to cancel), funds convert into closed-loop **Swiggy DineCash** minus a small convenience fee (e.g., 10%) rather than leaking off-platform.

---

## 6. Functional Requirements

### FR-1: Student Authentication & Campus Verification
- **Description:** Users sign in using Supabase Auth and verify campus affiliation before creating or joining squad lobbies.
- **Requirements:**
  - Support campus email verification (`@*.edu`, `@*.ac.in`) plus a streamlined Hackathon Demo Student Verification toggle for instant judge testing.
  - Store user profile (`user_id`, `display_name`, `campus_id`, `verified_student`, `monthly_rerolls_remaining`).
- **Acceptance Criteria:**
  - Unverified users cannot lock a Mystery Pass.
  - Authenticated users receive a persistent session token passed to FastAPI endpoints.

### FR-2: Multiplayer Squad Lobby & Realtime Sync
- **Description:** Host creates a room and shares a 6-character code (`MYST-XXXX`) or deep link; friends join live across separate browsers/devices.
- **Requirements:**
  - Room creation captures: `squad_size` (2–8), `slot_time` (2:30 PM – 6:30 PM), `budget_tier_inr` (199/299/399), `vibe_tag`, and `campus_id`.
  - Members joining the room select their `dietary_pref` (`VEG` / `NON_VEG`) and optionally vote on vibe tag.
  - All member joins, dietary changes, vibe votes, payment locks, and T-45 reveals propagate in < 500 ms via Supabase Realtime.
- **Acceptance Criteria:**
  - Opening the same room URL in 2–4 separate browser windows reflects live participant roster, dietary totals, and payment progress simultaneously without manual refresh.

### FR-3: Autonomous Yield Matching & Combo Synthesis (Swiggy MCP + LLM)
- **Description:** Backend agent finds real nearby restaurants, off-peak slots, and active offers via Swiggy Dineout MCP and synthesizes fixed all-inclusive combos.
- **Requirements:**
  - Execute MCP tool chain via `mcp` Python SDK:
    1. `search_restaurants_dineout` around campus coordinates (`radius <= 5 km`).
    2. `get_available_slots` for candidate venues in the requested afternoon window.
    3. `get_restaurant_offers` to evaluate existing discount margin and off-peak yield headroom.
  - Use **Gemini 2.5 Flash** (with structured JSON schema output) to:
    - Score candidates on off-peak yield fit, rating (`>= 4.2★`), vibe alignment, and travel proximity.
    - Synthesize a fixed Veg / Non-Veg combo matching the selected budget tier (`₹199` / `₹299` / `₹399`).
    - Generate 3–4 enticing, **non-identifying clues** (explicitly scrubbing venue name, street address, brand-unique dish trademarks, and landmark identifiers).
  - Encrypt/seal the real venue details (`venue_id`, `name`, `address`, `exact_lat`, `exact_lng`, `offer_id`) server-side in `MYSTERY_PASS` and issue an opaque `mystery_token`.
  - Log every MCP request/response payload and latency to `MCP_TRACE_LOG`.
- **Acceptance Criteria:**
  - Matched response returned to client contains zero occurrences of restaurant name or exact address.
  - Fallback record-and-replay cache activates seamlessly if an upstream MCP call times out (> 8s) or is unreachable during offline testing, clearly tagging `source: "live_mcp" | "cached_replay"` in the trace log.

### FR-4: Prepaid Pass Lock & 15-Minute Partial Payment Hold
- **Description:** Each squad member locks their share (`₹199` / `₹299` / `₹399`) inside the lobby.
- **Requirements:**
  - First payment transitions room from `YIELD_MATCHED` to `PAYMENT_HOLD` and sets `hold_expires_at = now + 15 mins`.
  - Each member triggers `POST /api/squad/{room_code}/pay` (simulated UPI/Swiggy Pay confirmation in prototype).
  - Once `paid_count == squad_size`, room transitions to `MYSTERY_LOCKED` and generates individual/group `qr_signature` (encrypted until T-45).
- **Acceptance Criteria:**
  - UI renders live per-member payment badges (`Pending` / `Paid`) and the 15-minute hold timer when partially paid.

### FR-5: Clue Card & Blurred Radius Map
- **Description:** While in `MYSTERY_LOCKED` state, squad members view the countdown timer, clue pills, and a blurred map zone.
- **Requirements:**
  - Render **Leaflet** map showing campus pin and a translucent **radius circle** (jittered center offset by 300–600m from true venue coordinates so users cannot reverse-engineer exact location by finding the circle center!).
  - Render live `HH:MM:SS` countdown to `reveal_at` (`slot_time - 45 minutes`).
- **Acceptance Criteria:**
  - Inspecting the client map props or network payload prior to T-45 does not expose exact restaurant latitude/longitude.

### FR-6: Synchronized T-45 Reveal, QR Pass & Swiggy Scenes Cross-Sell
- **Description:** At T-45 minutes, every connected client triggers the reveal experience simultaneously.
- **Requirements:**
  - Backend calls **Swiggy Scenes MCP** (`discover_events`) using the revealed restaurant's coordinates for the same evening window (6:00 PM – 10:30 PM) and selects the top nearby event (open-mic, screening, comedy gig, live music).
  - Frontend executes a **Framer Motion 3D card-flip** transition revealing:
    - Restaurant name, star rating, full address, and commute distance.
    - Exact **Leaflet** map pin drop + "Open in Maps" directions link.
    - Scannable QR Check-In Pass (`qrcode.react`) encoding `pass_id`, `room_code`, `pax_count`, `veg_count`, `non_veg_count`, `combo_tier`, and HMAC `qr_signature`.
    - Fixed Veg & Non-Veg combo checklist (`All-Inclusive • Paid in Full`).
    - Paired **Swiggy Scenes** evening event card with distance from restaurant and CTA ("Book Squad Hangout Next").
- **Acceptance Criteria:**
  - All open squad tabs flip simultaneously within 1 second of T-45 trigger.

### FR-7: Re-Roll Token & DineCash Guardrail Actions
- **Description:** Pre-reveal safety valve for hesitant squads without breaking merchant protection.
- **Requirements:**
  - Prior to `T-45:00`, host/member with available monthly token can invoke **Use Re-Roll Token** -> invalidates current `mystery_token`, decrements `RE_ROLL_LEDGER`, excludes previous `venue_id`, and runs a fresh MCP match.
  - After `T-45:00`, Re-Roll and Refund buttons are disabled with clear policy copy (*"Venue revealed — pass is locked for kitchen prep"*).
- **Acceptance Criteria:**
  - Re-Roll succeeds pre-T-45 and produces a strictly different venue; blocked post-T-45 with HTTP `409 Conflict`.

### FR-8: Presenter Simulator Controls & Live MCP Trace Drawer
- **Description:** Built-in hackathon demonstration tools for the 2-minute evaluation video and live judging.
- **Requirements:**
  - **Presenter Toggle (`Fast-Forward to T-45:00`):** Advances `reveal_at` to `now` via `POST /api/demo/fast-forward`, triggering real `discover_events` MCP execution and synchronized reveal across all connected squad sessions.
  - **Collapsible "Under the Hood: Live Swiggy MCP Agent" Drawer:** Displays real-time ordered timeline of MCP calls (`search_restaurants_dineout -> get_available_slots -> get_restaurant_offers -> discover_events`), execution status, latency (`ms`), and expandable JSON payloads fetched from `/api/mcp/trace/{room_code}`.
  - Note: Trace Drawer includes a visible badge distinguishing **"Developer / Judge Inspector View"** from the **Student View** so judges understand venue IDs are hidden from students in production.

---

## 7. System Architecture & Swiggy MCP Integration

### 7.1 High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Next.js Frontend (TypeScript + Tailwind + shadcn/ui)"]
        Lobby["Squad Lobby & Voting UI"]
        Reveal["Framer Motion T-45 Card-Flip + QR (qrcode.react)"]
        Map["Leaflet Map (Jittered Circle -> Exact Pin)"]
        Drawer["Under the Hood: Live MCP Trace Drawer"]
        Sim["Presenter Control: Fast-Forward to T-45:00"]
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth (Student Verification)"]
        RT["Supabase Realtime (Room Broadcast & Presence)"]
        PG[("Supabase PostgreSQL")]
    end

    subgraph FastAPI["FastAPI Backend (Python)"]
        Router["REST API Layer (/api/squad/*, /api/demo/*, /api/mcp/*)"]
        Agent["Yield Scorer & Clue Synthesizer (Gemini 2.5 Flash)"]
        Vault["Mystery Token Vault (AES/HMAC Sealing)"]
        MCP["Official MCP Python SDK Client (mcp)"]
    end

    subgraph SwiggyMCP["Swiggy MCP Servers"]
        Dineout["Swiggy Dineout MCP"]
        Scenes["Swiggy Scenes MCP"]
    end

    Lobby <-->|"JWT Auth"| Auth
    Lobby <-->|"Live Room Sync"| RT
    Lobby --> Router
    Sim --> Router
    Router --> Agent
    Router --> Vault
    Router --> PG
    Agent <--> MCP
    MCP <--> Dineout
    MCP <--> Scenes
    Router -->|"Sanitized Clues / T-45 Reveal"| Reveal
    Router -->|"Trace Logs"| Drawer
    Reveal --> Map
```

### 7.2 Live Swiggy MCP Tool Chain

| Step | MCP Server | Tool Name | Key Inputs | Purpose in MysteryTable |
| :--- | :--- | :--- | :--- | :--- |
| **1** | Swiggy Dineout MCP | `search_restaurants_dineout` | `lat`, `lng`, `radius_km=5`, `min_rating=4.2` | Discover candidate campus-adjacent cafes & casual dining spots |
| **2** | Swiggy Dineout MCP | `get_available_slots` | `restaurant_ids`, `date`, `window="14:30-18:30"` | Confirm real-time off-peak table availability for `squad_size` |
| **3** | Swiggy Dineout MCP | `get_restaurant_offers` | `restaurant_ids` | Inspect active offer headroom to price fixed `₹199/₹299/₹399` all-in combos |
| **4** | Swiggy Scenes MCP | `discover_events` | `venue_lat`, `venue_lng`, `evening_window="18:00-22:30"` | Attach a contextual nearby evening hangout at T-45 reveal |

### 7.3 MCP Resilience & Record-Replay Strategy
- **Primary Mode (`LIVE`):** FastAPI `mcp` client connects directly to Swiggy Dineout & Scenes MCP servers.
- **Graceful Fallback (`CACHED_REPLAY`):** If a live MCP server returns a transient 5xx, auth expiry, or > 8s timeout during a demo, the backend falls back to a pre-recorded real MCP response snapshot for that campus neighborhood and flags `is_cached_replay: true` in `MCP_TRACE_LOG` for transparency.

---

## 8. Backend API Specification

All authenticated endpoints require `Authorization: Bearer <supabase_jwt>`.

### 8.1 Squad & Matching Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/squad/create` | Create a new squad room, generate `room_code`, join host as member 1 |
| `POST` | `/api/squad/{room_code}/join` | Join existing room with `dietary_pref` and optional `vibe_vote` |
| `POST` | `/api/squad/{room_code}/match` | Execute Dineout MCP pipeline + Gemini yield scoring + seal `mystery_token` |
| `POST` | `/api/squad/{room_code}/pay` | Lock member's fixed per-head share; start 15-min hold or finalize `MYSTERY_LOCKED` |
| `POST` | `/api/squad/{room_code}/reroll` | Spend 1 monthly Re-Roll Token (only allowed pre-T-45) to match a new venue |
| `POST` | `/api/squad/{room_code}/cancel` | Cancel pre-T-45 lock and convert balance to closed-loop DineCash |
| `GET` | `/api/squad/{room_code}` | Fetch current room state; returns masked clues pre-T-45 or full payload post-T-45 |
| `POST` | `/api/squad/{room_code}/reveal` | Verify `now >= reveal_at`, call Scenes MCP `discover_events`, decrypt & broadcast reveal |

### 8.2 Demo & Observability Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/demo/fast-forward` | Demo control: sets `reveal_at = now` for `room_code` and triggers `/reveal` |
| `GET` | `/api/mcp/trace/{room_code}` | Returns ordered `MCP_TRACE_LOG` entries (tool names, latency, JSON payloads) |

### 8.3 Example Payload: `GET /api/squad/{room_code}` (Pre-T-45 vs. Post-T-45)

**Pre-T-45 Response (Strict Zero-Spoiler):**
```json
{
  "room_code": "MYST-4821",
  "status": "MYSTERY_LOCKED",
  "slot_time": "2026-12-18T16:00:00+05:30",
  "reveal_at": "2026-12-18T15:15:00+05:30",
  "budget_tier_inr": 199,
  "mystery_pass": {
    "mystery_token": "mtok_9f8a2c1d",
    "is_revealed": false,
    "clues": [
      "3.1 km from campus (~12 min auto)",
      "4.4★ rated • Chill Aesthetic Cafe",
      "Known for peri-peri platters, loaded fries & cold brews"
    ],
    "blurred_zone": {
      "anchor_lat": 12.9345,
      "anchor_lng": 77.6102,
      "radius_meters": 900
    }
  }
}
```

**Post-T-45 Response (Unveiled):**
```json
{
  "room_code": "MYST-4821",
  "status": "UNVEILED_T45",
  "mystery_pass": {
    "mystery_token": "mtok_9f8a2c1d",
    "is_revealed": true,
    "venue": {
      "name": "Third Wave Coffee & Kitchen (Koramangala 4th Block)",
      "rating": 4.4,
      "address": "80 Feet Rd, Koramangala 4th Block, Bengaluru",
      "lat": 12.9358,
      "lng": 77.6241,
      "distance_km": 3.1
    },
    "combo_breakdown": {
      "veg": ["2x Peri-Peri Paneer Skewers", "2x Classic Cold Brew"],
      "non_veg": ["2x Smoky Chicken Sliders", "2x Iced Vietnamese Latte"]
    },
    "qr_payload": "MYST|MYST-4821|4PAX|2V2NV|199|sig_84ab19",
    "paired_scenes_event": {
      "title": "Indie Acoustic Sunset Open-Mic",
      "venue_name": "Atta Galatta Rooftop",
      "distance_from_cafe_km": 0.7,
      "start_time": "18:30",
      "price_inr": 149
    }
  }
}
```

---

## 9. Database Schema & Realtime Channels

### 9.1 Entity-Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ SQUAD_MEMBER : joins
    USERS ||--o{ RE_ROLL_LEDGER : owns
    SQUAD_ROOM ||--|{ SQUAD_MEMBER : contains
    SQUAD_ROOM ||--|| MYSTERY_PASS : locks
    SQUAD_ROOM ||--|{ MCP_TRACE_LOG : records

    USERS {
        uuid user_id PK
        string email
        string display_name
        string campus_id
        boolean is_student_verified
        int dinecash_balance_inr
    }

    SQUAD_ROOM {
        uuid room_id PK
        string room_code UK
        uuid host_user_id FK
        string campus_id
        int squad_size
        int budget_tier_inr
        string vibe_tag
        timestamptz slot_time
        timestamptz hold_expires_at
        string status
        timestamptz created_at
    }

    SQUAD_MEMBER {
        uuid member_id PK
        uuid room_id FK
        uuid user_id FK
        string dietary_pref
        string vibe_vote
        string payment_status
        int paid_amount_inr
        timestamptz paid_at
    }

    MYSTERY_PASS {
        uuid pass_id PK
        uuid room_id FK
        string mystery_token UK
        text encrypted_venue_payload
        jsonb public_clues_json
        jsonb blurred_zone_json
        text qr_signature
        timestamptz reveal_at
        jsonb paired_scenes_event_json
        boolean is_revealed
    }

    MCP_TRACE_LOG {
        uuid trace_id PK
        uuid room_id FK
        string mcp_server
        string tool_name
        jsonb request_payload
        jsonb response_payload
        int latency_ms
        boolean is_cached_replay
        timestamptz created_at
    }

    RE_ROLL_LEDGER {
        uuid ledger_id PK
        uuid user_id FK
        string month_key
        int tokens_remaining
    }
```

### 9.2 Supabase Realtime & RLS Design
- **Realtime Channel:** `room:{room_code}`
  - **Presence:** Active connected squad members in the lobby.
  - **Postgres Changes / Broadcast Events:**
    - `MEMBER_JOINED` / `MEMBER_UPDATED`
    - `MATCH_READY` (clues + blurred zone ready)
    - `PAYMENT_UPDATED` (progress `2/4 paid` + hold countdown)
    - `PASS_REVEALED` (triggers synchronized Framer Motion card-flip across all clients)
- **Row-Level Security (RLS):**
  - Client apps **never** query `MYSTERY_PASS.encrypted_venue_payload` directly from Supabase; all pass reads flow through FastAPI `/api/squad/{room_code}` so the server enforces the `T-45` seal check.

---

## 10. Non-Functional Requirements & Security

| Requirement | Target | Implementation Note |
| :--- | :--- | :--- |
| **Spoiler Prevention** | 0 leaks before `T-45:00` | `encrypted_venue_payload` encrypted at rest with server-side secret (`Fernet` / `AES-GCM`); jittered map anchor prevents geometric triangulation |
| **Realtime Sync Latency** | < 500 ms p95 | Supabase Realtime WebSockets across connected lobby clients |
| **Yield Match API Latency** | < 4.5s p95 | Parallel async `asyncio.gather` calls across `get_available_slots` & `get_restaurant_offers` + Gemini 2.5 Flash structured output |
| **Prompt Injection Defense** | Strict schema | LLM input passes typed enums (`squad_size`, `budget_tier`, `vibe_tag`), never raw arbitrary prompt strings |
| **Mobile-First Viewport** | 375px – 430px primary | Designed to look native on mobile screens while supporting split-screen desktop demo view with MCP Trace Drawer |

---

## 11. UX Flows, Screen Specifications & Edge Cases

### 11.1 Core Screens (Next.js App)
1. **Student Gate & Landing (`/`)**: Campus email/ID quick verification + "Create Squad Room" / "Join Room Code" CTA.
2. **Squad Lobby (`/room/[code]`)**:
   - Header: Room code copy chip, slot window (`Today, 4:00 PM`), budget tier pill (`₹199 All-Incl.`).
   - Live Roster Grid: Avatars, `Veg` / `Non-Veg` toggles, vibe vote tally, and payment status chips.
   - Primary Action: "Find Mystery Table" (runs live MCP pipeline with progress steps visible).
3. **Locked Mystery Pass & Countdown (`/room/[code]`)**:
   - Pulsing countdown clock (`Time to Unveil: 02:14:38`).
   - Clue Cards + Blurred **Leaflet** Radius Map.
   - Pre-T-45 Secondary Actions: "Re-Roll Venue (1 Free Left)" or "Convert to DineCash".
   - Presenter Toolbar (subtle bottom bar): `Fast-Forward to T-45:00` + `Inspect Swiggy MCP Agent` button.
4. **T-45 Synchronized Reveal (`/room/[code]`)**:
   - 3D **Framer Motion** card flip -> Venue Name, Rating, Address, Exact Map Pin, Scannable QR Pass (`qrcode.react`), Fixed Combo Breakdown, and **Swiggy Scenes** Evening Event Card.

### 11.2 Edge Cases Handled
- **No Matching Venues Within 5 km / Budget Tier:** Agent automatically suggests expanding radius to `6.5 km` or upgrading from `₹199` to `₹299` tier with 1-click retry.
- **Squad Member Drops During 15-Min Hold:** Host gets a toast notification (`"1 friend hasn't paid — Lock table for 3 instead or release?"`).
- **No Nearby Scenes Event Found:** Gracefully falls back to top campus-wide weekend/evening Swiggy Scenes pick with clear distance indicator.
- **Duplicate Tab / Refresh Recovery:** Re-entering `/room/[code]` restores exact room state (`LOBBY_OPEN`, `PAYMENT_HOLD`, `MYSTERY_LOCKED`, or `UNVEILED_T45`) from backend + Supabase.

---

## 12. Unit Economics, RevPASH Model & Pilot Rollout

### 12.1 Restaurant RevPASH Model
$$\text{RevPASH} = \frac{\text{Total Revenue in Window}}{\text{Available Seats} \times \text{Operating Hours}}$$

- **Baseline (2:30 PM – 6:30 PM, 40-seat cafe):** ~30% utilization (12 seats/hr) at ₹180 avg spend = **₹54 RevPASH**.
- **With MysteryTable (+3 Mystery Squads of 4):** +12 seats/hr at ₹249 avg prepaid pass = **₹72.68 RevPASH (+₹18.68, +34.6% afternoon lift)** with predictable batch kitchen prep. These are gross figures on assumed, not measured, inputs.

### 12.2 Swiggy Take-Rate & Cross-Sell Math
- **Group Table AOV:** ₹800 – ₹1,200 per 4-student squad (vs. ~₹180 solo Food delivery).
- **Take-Rate / Platform Margin:** Standard Dineout commission + Scenes cross-sell ticket fee, with near-zero customer acquisition cost via viral WhatsApp squad invites (1 host brings 3–7 peers organically).

### 12.3 8-Week Campus Pilot Plan
- **Footprint:** 15 partner cafes across 2–3 dense college clusters (e.g., Koramangala / HSR / North Campus / Powai).
- **Weeks 1–2:** Onboard 15 cafes with 2:30–6:30 PM fixed combos (`₹199` / `₹299`), verify student cohorts via campus ambassadors.
- **Weeks 3–6:** Run live MysteryTable drops, monitor partial-hold completion, Re-Roll usage, and T-45 check-in rates.
- **Weeks 7–8:** Measure 30-day repeat squad rate, Scenes cross-sell lift, and partner cafe retention before city-wide rollout.

---

## 13. Risks & Mitigations

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| **Students cancel after seeing venue at T-45** | High | Passes are prepaid and strictly non-refundable post-T-45; offer 1 free pre-T-45 Re-Roll/month and pre-T-45 DineCash conversion |
| **T-45 reveal leaves insufficient commute time** | Medium | Filter candidates by commute time (<= 20 min) or trigger reveal at T-60 for venues > 3.5 km away |
| **Partner cafes run out of combo items** | Medium | Sync fixed combo cap per slot during merchant onboarding; `get_available_slots` gates max squad capacity |
| **Swiggy MCP latency or rate limits during demo** | Medium | Parallel async calls + deterministic record-and-replay cache layer transparently surfaced in the MCP Trace Drawer |
| **Dietary mix mismatch at the table** | Low | Explicit per-member `VEG` / `NON_VEG` counts encoded into both the kitchen combo prompt and the QR check-in pass |
