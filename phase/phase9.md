# Phase 9: Full Multi-Device System E2E, Edge Cases, Demo Polish & Deployment Readiness

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Full multi-context end-to-end lifecycle & edge-case suite (`e2e/tests/phase9_full_system.spec.ts`), backend + frontend regression gate, 1080p split-screen walkthrough rehearsal, production/staging deployment checklist, and 5-slide pitch capture verification  
**Prerequisites:** Phases 0–8 completed (`phase0_health.spec.ts` through `phase8_trace_drawer.spec.ts` all passing)  
**Aligned Structure:** `e2e/tests/phase9_full_system.spec.ts` + `e2e/fixtures/squad_fixtures.ts` + full-stack (`dashboard/`, `backend/`, `supabase/`)

---

## Table of Contents

1. [Phase 9 Objectives & Release Gate](#1-phase-9-objectives--release-gate)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Full Multi-Device End-to-End Lifecycle Flow](#3-full-multi-device-end-to-end-lifecycle-flow)
4. [Step 1: Full System & Edge-Case Fixtures (`e2e/fixtures/squad_fixtures.ts`)](#4-step-1-full-system--edge-case-fixtures-e2efixturessquad_fixtures-ts)
5. [Step 2: Full System Playwright Suite (`e2e/tests/phase9_full_system.spec.ts`)](#5-step-2-full-system-playwright-suite-e2etestsphase9_full_systemspects)
6. [Step 3: Full Regression, Security & Performance Audit](#6-step-3-full-regression-security--performance-audit)
7. [Step 4: 2-Minute Split-Screen Video Demo Runbook](#7-step-4-2-minute-split-screen-video-demo-runbook)
8. [Step 5: Cloud Deployment & Hackathon Submission Checklist](#8-step-5-cloud-deployment--hackathon-submission-checklist)
9. [Phase 9 Final Exit Criteria](#9-phase-9-final-exit-criteria)

---

## 1. Phase 9 Objectives & Release Gate

Phase 9 validates **Swiggy MysteryTable** as a cohesive, fault-tolerant system under realistic multi-user concurrency, edge-case conditions, and live demo conditions:

1. **Zero-Mock Happy-Path Continuity:** Runs one continuous multi-browser scenario from `/` -> Campus Gate -> Create Room -> Realtime Invite & Vote -> Live Dineout MCP Yield Match -> Per-Head Pass Lock -> Monthly Re-Roll -> Time-Warp T-45 Reveal -> QR Pass + Pin Map + Swiggy Scenes Pairing -> Live MCP Trace Drawer inspection.
2. **Adversarial & Edge-Case Resilience:** Verifies non-host match blocking, post-reveal `409 POST_REVEAL_LOCKED` enforcement, zero-spoiler network payloads prior to T-45, empty-venue `422` guidance, hold timeout recovery, and MCP replay fallback labeling.
3. **Demo Video & Pitch Integration:** Establishes a deterministic 2-minute split-screen walkthrough script matching the 70% Business Case / 30% Prototype evaluation rubric.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `e2e/fixtures/squad_fixtures.ts` | Update | Add 3-student multi-context fixtures, edge-case payloads, and deterministic test timing helpers |
| `e2e/tests/phase9_full_system.spec.ts` | Create | Comprehensive end-to-end multi-device lifecycle + adversarial & edge-case Playwright suite |
| `dashboard/` | Polish | Final responsive spacing, loading/error toast polish, and `npm run build` zero-warning check |
| `backend/` | Polish | Final `pytest` full suite pass, OpenAPI schema check, and CORS/env validation for deployment |

---

## 3. Full Multi-Device End-to-End Lifecycle Flow

```mermaid
flowchart TB
    Start["Phase 9 Full-System Suite"] --> Auth["1. Multi-Context Campus Auth\n(Host A + Friend B + Friend C)"]
    Auth --> Lobby["2. Create Room & Realtime Voting\n(4-Seat Cap, ₹199 Tier, 2V / 1NV)"]
    Lobby --> Match["3. Swiggy Dineout MCP Yield Match\n(Clues Masked, Zone Jittered, Zero Spoilers)"]
    Match --> Pay["4. Sequential Per-Head Pass Lock\n(PAYMENT_HOLD -> MYSTERY_LOCKED)"]
    Pay --> Reroll["5. Pre-T-45 Monthly Re-Roll\n(Excludes Prior Venue, Token 1 -> 0)"]
    Reroll --> Warp["6. Presenter Time-Warp to T-45:00\n(Scenes MCP discover_events Triggered)"]
    Warp --> Sync["7. Synchronized Reveal Across All 3 Browsers\n(3D Flip + Exact Pin + QR SVG + Scenes Card)"]
    Sync --> Trace["8. Live MCP Trace Drawer Audit\n(4 Stages + Redaction Diff Verified)"]
    Trace --> Guard["9. Post-Reveal Lockouts & Reload Persistence\n(409 POST_REVEAL_LOCKED Verified)"]
```

---

## 4. Step 1: Full System & Edge-Case Fixtures (`e2e/fixtures/squad_fixtures.ts`)

Ensure `squad_fixtures.ts` provides clean, isolated test helpers so `phase9_full_system.spec.ts` can run repeatedly without stale state collisions:
- **Seeded Verified Students:** `Student A (Host)`, `Student B`, and optional `Student C` (`student.c@campus.ac.in`).
- **Room Cleanup / Reset Helper:** Generates fresh rooms via UI or API and ensures each test run starts with clean `monthly_rerolls_remaining = 1` for the demo test user (via a test-only reset helper or fresh monthly state in test DB).
- **Network Payload Inspector Helper:** Reusable assertion function `assertNoVenueLeak(jsonBody, forbiddenTokens)` scanning serialized JSON responses prior to T-45.

---

## 5. Step 2: Full System Playwright Suite (`e2e/tests/phase9_full_system.spec.ts`)

### 5.1 Scenario A — Complete Multi-Device Lifecycle (End-to-End)
1. **Launch 2+ Isolated Browser Contexts (`contextA`, `contextB`):**
   - `pageA` signs in as Student A, opens `/lobby`, confirms `Re-Roll Tokens: 1 / 1 Free`, and creates a `₹199`, `4:00 PM`, `Chill Aesthetic Cafe` room.
   - `pageB` opens the shared `/squad/MYST-XXXX` invite URL while logged out, authenticates via `?next=` redirect as Student B, and joins as `NON_VEG`.
2. **Realtime Alignment & Match:**
   - Toggle dietary/vibe votes on `pageB`; verify `pageA` updates live without refresh.
   - On `pageA`, open `[data-testid="toggle-trace-drawer-btn"]` so the split-screen MCP Trace Drawer is visible during matching.
   - Click `[data-testid="find-mystery-table-btn"]`.
   - Assert network response contains zero venue name/address/exact coords (`revealed_pass === null`), `[data-testid="mystery-clues-card"]` renders on both `pageA` and `pageB`, and `[data-testid="blurred-radius-map"]` displays the jittered circle.
3. **Per-Head Pass Locking & Hold Transition:**
   - `pageA` pays ₹199 -> assert **both** pages show `PAYMENT_HOLD` + `1 / 2 Paid` + 15-minute hold countdown.
   - `pageB` pays ₹199 -> assert **both** pages transition to `MYSTERY_LOCKED` + `2 / 2 Paid` + `[data-testid="countdown-timer"]`.
4. **Pre-T-45 Monthly Re-Roll:**
   - Capture `mystery_token` (`token1`) before re-roll.
   - `pageA` clicks `[data-testid="reroll-btn"]` and confirms -> assert `token2 !== token1`, new clues sync to `pageB`, and token badge drops to `0 / 1`.
5. **Time-Warp T-45 Reveal & Scenes Pairing:**
   - `pageA` clicks `[data-testid="time-warp-btn"]`.
   - Assert **both** `pageA` and `pageB` simultaneously flip to `[data-testid="revealed-venue-card"]`, displaying:
     - Restaurant name, star rating, address, and Veg/Non-Veg fixed combos (`Paid in Full`)
     - `[data-testid="qr-redemption-pass"] svg`
     - `[data-testid="revealed-pin-map"]` + Google Maps directions link
     - `[data-testid="scenes-cross-sell-card"]`
6. **Trace Drawer & Post-Reveal Guardrails:**
   - Assert `McpTraceDrawer` lists Dineout (`search_restaurants_dineout`, `get_available_slots`, `get_restaurant_offers`) + Scenes (`discover_events`) steps and Redaction Diff.
   - Reload `pageA` and `pageB` -> assert unveiled state persists.
   - Verify direct `POST /api/squads/{roomCode}/reroll` and `POST /api/squads/{roomCode}/cancel` return `409 POST_REVEAL_LOCKED`.

### 5.2 Scenario B — Edge & Adversarial Cases
1. **Unauthenticated & Non-Member Access:**
   - A 3rd user (`Student C`) not in `roomCode` calling `GET /api/squads/{roomCode}` directly receives `403 NOT_A_SQUAD_MEMBER`.
2. **Non-Host Match Guard:**
   - `Student B` (non-host) calling `POST /api/squads/{roomCode}/match` receives `403 ONLY_HOST_CAN_MATCH`.
3. **Zero-Venue `422` Fallback Suggestion:**
   - Request match with an impossible constraint fixture (e.g., all candidate venues in `excluded_venue_ids`) -> assert FastAPI returns `422 NO_ELIGIBLE_VENUES` and UI renders a clean retry suggestion banner instead of a blank screen.
4. **Trace Drawer Lockdown Check:**
   - Document verification step confirming `GET /api/mcp-trace/{roomCode}` returns `403 TRACE_INSPECTOR_DISABLED` when `ENABLE_DEMO_CONTROLS=false`.

---

## 6. Step 3: Full Regression, Security & Performance Audit

Run the complete automated verification suite across backend, frontend, and E2E before recording or deploying:

1. **Backend Full Pytest Suite:**
   ```bash
   cd backend
   source .venv/bin/activate
   pytest -v
   ```
2. **Frontend Typecheck & Production Build:**
   ```bash
   cd dashboard
   npx tsc --noEmit
   npm run build
   ```
3. **Full Sequential E2E Suite (Phases 0–9):**
   ```bash
   cd e2e
   npx playwright test --workers=1
   ```
4. **Security & Hygiene Audit:**
   - Confirm `.env` and `.env.local` are untracked (`git status --ignored`).
   - Confirm `SUPABASE_SERVICE_ROLE_KEY`, `MYSTERY_VAULT_KEY`, `QR_SIGNING_SECRET`, and `GEMINI_API_KEY` appear only in `backend/` and never in `dashboard/` bundles (`grep -R "SERVICE_ROLE\|VAULT_KEY" dashboard/src dashboard/app` returns zero matches).

---

## 7. Step 4: 2-Minute Split-Screen Video Demo Runbook

Record in **1080p 60fps** (OBS Studio / Tella / Loom) with the desktop split-screen layout active (`440px` Squad UI on left, `Live Swiggy MCP Agent` Trace Drawer on right):

| Time | On-Screen Action | What Judges See & Hear |
| :--- | :--- | :--- |
| **0:00 – 0:20** | Open `/lobby` -> Create `4-person, 4:00 PM, ₹199, Chill Vibe` room | Hook: solving campus Food-Rich / Dineout-Poor gap & dead 2:30–6:30 PM cafe capacity |
| **0:20 – 0:45** | Show 2nd browser window joining via invite link & voting `Veg / Non-Veg` live | Real-time Supabase multiplayer sync, zero awkward bill splitting |
| **0:45 – 1:10** | Click `"Find Mystery Table"` -> point to Trace Drawer on right | Live `search_restaurants_dineout -> get_available_slots -> get_restaurant_offers` + Gemini combo synthesis + Redaction Diff hiding venue identity |
| **1:10 – 1:30** | Lock ₹199 all-inclusive shares -> show Blurred Radius Map & Re-Roll Token | Anti-no-show / anti-spoiler guardrails (`15-min hold`, `1 free monthly Re-Roll`, `DineCash`) |
| **1:30 – 2:00** | Click `"Fast-Forward Clock to T-45:00"` -> watch both screens flip simultaneously | Live `discover_events` Scenes MCP call, 3D card flip, Leaflet exact pin drop, scannable QR pass (`₹0 due`), and Swiggy Scenes evening cross-sell |

---

## 8. Step 5: Cloud Deployment & Hackathon Submission Checklist

### 8.1 Deployment Targets
- **Supabase Cloud:** Apply `supabase/schema.sql`, enable Email OTP / Auth redirect URLs for production domain, and seed demo student accounts.
- **FastAPI (`backend/`):** Deploy to Render / Railway / Cloud Run with production env vars (`CORS_ORIGINS=https://your-dashboard.vercel.app`).
- **Next.js (`dashboard/`):** Deploy to Vercel (`Root Directory: dashboard`), verify `NEXT_PUBLIC_API_BASE_URL` points to deployed FastAPI URL.

### 8.2 Hackathon Submission Assets
- [ ] **Live Web Prototype URL** (deployed or local 1080p walkthrough verified)
- [ ] **2-Minute Walkthrough Video** (1080p split-screen showing live MCP traces + synchronized T-45 reveal)
- [ ] **5-Slide Business Case PDF** (capturing primary campus survey + 48-hr fake-door metrics, RevPASH unit economics, live prototype screenshots, and 8-week pilot + anti-no-show guardrails)

---

## 9. Phase 9 Final Exit Criteria

- [ ] `pytest -v` passes 100% of backend unit & integration tests.
- [ ] `dashboard` passes `npx tsc --noEmit` and `npm run build` with zero errors.
- [ ] Full Playwright suite (`phase0` through `phase9_full_system.spec.ts`) passes cleanly end-to-end.
- [ ] Zero secret leakage in frontend bundles and zero pre-T-45 venue spoilers in browser network responses.
- [ ] 2-minute split-screen demo walkthrough rehearsed cleanly end-to-end without manual DB edits.
