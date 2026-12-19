# Phase 10: Campus Validation, Unit Economics, 5-Slide Pitch Deck & Video Delivery

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Primary campus survey & 48-hour WhatsApp fake-door experiment, RevPASH unit economics model, 5-slide Business Case PDF blueprint (70% rubric), 1080p split-screen walkthrough production (30% rubric), and final hackathon submission gate  
**Prerequisites:** Phases 0–9 completed (`phase9_full_system.spec.ts` passing, live/local demo environment stable)  
**Scoring Alignment:** **70% Business Case (5-Slide PDF)** | **30% Prototype Walkthrough (2-Min Video)**

---

## Table of Contents

1. [Phase 10 Objectives & Judging Rubric Alignment](#1-phase-10-objectives--judging-rubric-alignment)
2. [Deliverables & Submission Asset Inventory](#2-deliverables--submission-asset-inventory)
3. [Step 1: Campus Primary Survey & 48-Hour Fake-Door Drop](#3-step-1-campus-primary-survey--48-hour-fake-door-drop)
4. [Step 2: RevPASH & Swiggy Cross-Sell Financial Model](#4-step-2-revpash--swiggy-cross-sell-financial-model)
5. [Step 3: 5-Slide Business Case PDF Blueprint](#5-step-3-5-slide-business-case-pdf-blueprint)
6. [Step 4: 1080p Split-Screen Video Production Guide](#6-step-4-1080p-split-screen-video-production-guide)
7. [Step 5: Final Pre-Submission Audit & Exit Gate](#7-step-5-final-pre-submission-audit--exit-gate)

---

## 1. Phase 10 Objectives & Judging Rubric Alignment

With the full-stack Next.js + FastAPI + Supabase + Swiggy MCP prototype verified in Phases 0–9, Phase 10 translates the engineering build into a **PM-grade business case and crisp product walkthrough**:

1. **Prove Demand with Primary Campus Data:** Replace generic assumptions with real numbers collected from 60–100 students and a live 48-hour WhatsApp fake-door test.
2. **Speak Hospitality & Swiggy PM Language:** Anchor merchant ROI in **RevPASH (Revenue Per Available Seat Hour)** and Swiggy ROI in **Food -> Dineout -> Scenes** cross-pollination + table AOV expansion.
3. **Pre-Empt Operations Objections:** Highlight the **non-refundable post-T-45 lock**, **15-minute partial payment hold**, **1 free monthly Re-Roll Token**, and **closed-loop DineCash fallback** directly on Slide 5.
4. **Deliver a Zero-Fluff 2-Minute Video:** Pair the live mobile squad flow with the real-time **Under the Hood: Live Swiggy MCP Agent** Trace Drawer so technical depth is unmistakable in 120 seconds.

---

## 2. Deliverables & Submission Asset Inventory

| Asset | Tool / Format | Target Purpose |
| :--- | :--- | :--- |
| **Campus Survey Form & Result Sheet** | Google Forms / Tally | Collect 60–100 student responses for Slide 1 validation metrics |
| **WhatsApp Fake-Door Micro-Test** | Short Tracked Link + Form | Measure 48-hr CTR, squad formation intent, and `₹199/₹299/₹399` tier split |
| **5-Slide Pitch Deck** | Figma / Canva -> PDF | 70% Business Case submission (max 5 slides, scannable metrics + live UI captures) |
| **Prototype Walkthrough Video** | OBS Studio / Tella / Loom -> MP4 (1080p, 60fps) | 30% Prototype Walkthrough (~2:00 runtime, split-screen UI + live MCP trace) |
| **Repository Documentation** | `README.md`, `docs/PRD.md`, `docs/TRD.md`, `phase/` | Clean engineering & product traceability for technical reviewers |

---

## 3. Step 1: Campus Primary Survey & 48-Hour Fake-Door Drop

### 3.1 Fast 5-Question Campus Survey (Target: 60–100 Students)
Distribute across hostel groups, lab batches, and campus clubs (takes < 45 seconds to complete):

1. **Food vs. Dineout Gap:** *"In the last 30 days, how many times did you order on Swiggy Food vs. book a table on Swiggy Dineout?"*
   - Options: `Swiggy Food 3+ times, Dineout 0 times` | `Both Food & Dineout` | `Neither` | `Dineout only`
2. **Primary Sit-Down Friction:** *"When hanging out with 3–6 friends on campus weekdays, what stops you most from going to a sit-down cafe?"*
   - Options: `Unpredictable final bill & awkward UPI splitting` | `Too far / commute time` | `Not knowing which place fits everyone's budget` | `Prefer hostel canteen`
3. **Afternoon Dead-Zone Overlap:** *"Which weekday afternoon window are you most often free after classes/labs?"*
   - Options: `2:30 PM – 4:30 PM` | `4:00 PM – 6:30 PM` | `After 6:30 PM only` | `Varies by day`
4. **Opaque Mystery Concept Pull:** *"Would you & 3 friends book a mystery cafe combo at ₹199/head (all-inclusive, zero extra bill) if rating >= 4.2★ and distance <= 5 km are guaranteed, and the cafe reveals 45 mins prior?"*
   - Options: `Yes, definitely` | `Maybe, depends on Veg/Non-Veg options` | `No, I need to know the name upfront`
5. **Tier & Scenes Pairing Appetite:** *"Which all-inclusive tier fits your squad best, and would you pair it with a nearby ₹149 evening open-mic / gig via Swiggy Scenes?"*
   - Budget Options: `₹199 (Snack + Drink)` | `₹299 (Main + Drink)` | `₹399 (Full Tasting)`
   - Scenes Add-on: `Yes, if walkable/nearby` | `Occasionally` | `Dining only`

### 3.2 48-Hour "Fake-Door" WhatsApp / Club Drop
Post in 2–3 active hostel or club groups with a tracked short link (recording unique clicks vs. completed 4-friend squad signups):

> **Draft WhatsApp Teaser Copy:**  
> Testing something new near campus this Thursday at 4:30 PM:  
> **Secret Cafe Squad Combo — ₹199 per head (all-inclusive, no extra taxes/bill shock)**  
> - Guaranteed `>= 4.2★` cafe within `5 km`  
> - Separate Veg & Non-Veg combos for squads of 4  
> - Exact cafe name unlocks 45 mins before your slot  
>  
> Only **5 squad passes** for the pilot drop — tap to lock your squad interest & pick your budget tier (`₹199` / `₹299`).  
> `[Tracked Link]`

### 3.3 Metrics to Extract for Slide 1
- `X%` of surveyed students ordered Swiggy Food in the last 30 days, while only `Y%` used Swiggy Dineout (**"Food-Rich, Dineout-Poor"** proof).
- `Z%` cited **unpredictable final bills / splitting friction** as their #1 dine-in blocker.
- Fake-door **Click-Through Rate (`CTR %`)**, **Squad Formation Intent (`%`)**, and **₹199 vs ₹299 tier split**.

---

## 4. Step 2: RevPASH & Swiggy Cross-Sell Financial Model

Use this exact hospitality math on **Slide 4**:

### 4.1 Restaurant Afternoon RevPASH Formula
$$\text{RevPASH} = \frac{\text{Total Restaurant Revenue in Window}}{\text{Available Seats} \times \text{Operating Hours}}$$

| Line Item (40-Seat Cafe, 2:30–6:30 PM Window = 160 Seat-Hours/Day) | Baseline (Without MysteryTable) | With MysteryTable (+3 Squads of 4) |
| :--- | :--- | :--- |
| **Occupied Seat-Hours / Afternoon** | ~48 seat-hrs (30% utilization) | **60 seat-hrs (37.5% utilization)** |
| **Incremental Mystery Covers** | 0 | **+12 prepaid student covers/day** |
| **Avg Spend / Mystery Cover** | ₹180 (existing walk-in mix) | **₹249 blended** (`₹199` / `₹299` mix) |
| **Afternoon Revenue** | ₹8,640 | **₹11,628+ (+34.6% gross lift, before commission, tax and food cost)** |
| **Afternoon RevPASH** | **₹54.00 / seat-hr** | **₹72.68 / seat-hr** |

### 4.2 Swiggy Ecosystem Lift
- **Solo Food Order vs. Group Table AOV:** ~₹180 solo delivery order -> **₹800 – ₹1,200** prepaid group Dineout table (4.4x–6.6x gross order value per transaction).
- **Viral Zero-CAC Distribution:** 1 squad host brings 3–7 verified peers into Swiggy Dineout via WhatsApp room invites.
- **Multi-Product Conversion:** Afternoon Dineout pass unlocks contextual **Swiggy Scenes** evening discovery at T-45 reveal.

---

## 5. Step 3: 5-Slide Business Case PDF Blueprint

Keep text sparse, bold metrics large, and every slide strictly tied to the rubric:

```mermaid
flowchart LR
    S1["Slide 1\nCampus Insight &\nFake-Door Data"] --> S2["Slide 2\nOpaque Yield Solution\n& T-45 Protection"]
    S2 --> S3["Slide 3\n4-Step Journey &\nLive Prototype UI"]
    S3 --> S4["Slide 4\nRevPASH Math &\nSwiggy Cross-Sell"]
    S4 --> S5["Slide 5\n8-Week Pilot &\nAnti-No-Show Guardrails"]
```

| Slide | Title | Visual Layout & Must-Have Elements |
| :---: | :--- | :--- |
| **1** | **Campus Insight & Validation** | Left: *"Food-Rich, Dineout-Poor"* gap + 70% empty cafe capacity (2:30–6:30 PM). Right: Big callout cards with your real **60–100 survey metrics** + **48-hr WhatsApp fake-door CTR & squad rate**. |
| **2** | **The Solution: Swiggy MysteryTable** | 3-pillar diagram: (1) Airline-style opaque yield pricing, (2) **T-45 identity mask** + campus gating preventing dinner price dilution, (3) Fixed `₹199/₹299/₹399` all-inclusive passes killing group bill anxiety. |
| **3** | **User Journey & Swiggy Ecosystem Flow** | 4-step horizontal flow (`Squad Lobby -> Live Dineout MCP Match -> Prepaid Lock -> T-45 Reveal + Swiggy Scenes`) + crisp **high-res screenshots** of your live Next.js Squad UI, 3D card flip, QR pass, and MCP Trace Drawer. |
| **4** | **Business Impact & Unit Economics** | Before vs. After afternoon **RevPASH** bar chart (`₹54 -> ₹72.68+`), Table AOV comparison (`₹180 solo Food` vs. `₹800–₹1,200 MysteryTable`), Dineout + Scenes attach rate projection, and take-rate math. |
| **5** | **Pilot Roadmap, Cost & Guardrails** | 8-week pilot timeline (`15 partner cafes` near `2–3 campuses`), target KPIs (repeat squad rate `>= 35%`, cafe retention `>= 80%`), low engineering/promo cost, and **Anti-Spoiler Guardrail Box** (*Prepaid non-refundable post-T-45 + 15-min hold + 1 free monthly Re-Roll Token + closed-loop DineCash*). |

---

## 6. Step 4: 1080p Split-Screen Video Production Guide

### 6.1 Recording Setup (OBS Studio / Tella / Loom)
- **Canvas Resolution:** `1920 x 1080` at `60 fps`.
- **Window Arrangement:**
  - **Left 65% (Desktop Split-Screen App):** `/squad/MYST-XXXX` with **Live Swiggy MCP Agent** drawer open (`440px` mobile squad UI + live JSON trace pane).
  - **Right 35% (Second Browser Window — Friend View):** Side-by-side second logged-in student session so judges visually witness realtime voting, payment lock sync, and simultaneous **T-45 3D card flip** across devices!
- **Audio:** Clear voiceover following the timed 2:00 script from `phase9.md` Section 7.

### 6.2 Pre-Recording Dry Run
1. Verify clean browser zoom (`100%`), hide personal bookmarks bar, and seed fresh `Student A` (`1/1` Re-Roll Token) & `Student B` accounts.
2. Confirm `GET /api/mcp-trace` shows real Swiggy Dineout & Scenes MCP calls cleanly without error banners.
3. Capture raw screenshots of `SquadLobby`, `MysteryCountdown` (blurred Leaflet map), `RevealCardFlip` (QR + exact pin + Scenes card), and `McpTraceDrawer` for **Slide 3** of the PDF deck.

---

## 7. Step 5: Final Pre-Submission Audit & Exit Gate

### 7.1 Final Submission Checklist
- [ ] **Primary Research Complete:** Survey (`60–100` responses) and 48-hour fake-door drop numbers finalized and cited accurately on Slide 1.
- [ ] **5-Slide PDF Exported:** Crisp typography, legible charts/screenshots at 100% zoom, zero placeholder text, exported under submission file-size limits.
- [ ] **2-Minute Walkthrough Video Verified:** Audio levels balanced, 1080p resolution sharp, live MCP trace + synchronized T-45 reveal clearly visible.
- [ ] **Repository Clean:** `README.md`, `docs/PRD.md`, `docs/TRD.md`, `phase/phase0.md`–`phase10.md`, and all passing tests (`pytest` + `playwright`) cleanly committed with zero leaked `.env` secrets.

### 7.2 Phase 10 Exit Gate (Ready to Submit)
- [ ] All 5 PDF slides reviewed against the 70% Business Case rubric.
- [ ] Prototype video reviewed against the 30% Walkthrough rubric (`<= 2:00` runtime or within exact competition limit).
- [ ] Submission portal upload confirmed prior to the **22 December 2026** deadline.
