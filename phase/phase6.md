# Phase 6: T-45 Reveal Guard, Scenes MCP Pairing, Countdown & Time-Warp Card Flip

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Server-enforced T-45 reveal engine (`reveal_guard.py`), `GET /status` & `POST /demo-fast-forward` (`routers/reveals.py`), Swiggy Scenes MCP `discover_events` execution at reveal time, server-synced `useCountdown.ts`, `MysteryCountdown.tsx`, `DemoTimeWarpBar.tsx`, and Framer Motion 3D `RevealCardFlip.tsx`  
**Prerequisites:** Phase 5 completed (`MYSTERY_LOCKED` state & `qr_signature` working, `phase5_pass_reroll.spec.ts` passing)  
**Aligned Structure:** `backend/services/reveal_guard.py` + `backend/routers/reveals.py` + `dashboard/hooks/useCountdown.ts` + `dashboard/components/reveal/` (`MysteryCountdown.tsx`, `DemoTimeWarpBar.tsx`, `RevealCardFlip.tsx`)

---

## Table of Contents

1. [Phase 6 Objectives & T-45 Unveil Mechanics](#1-phase-6-objectives--t-45-unveil-mechanics)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Synchronized T-45 Reveal & Scenes Pairing Sequence](#3-synchronized-t-45-reveal--scenes-pairing-sequence)
4. [Step 1: Reveal Schemas (`backend/models/schemas.py`)](#4-step-1-reveal-schemas-backendmodelsschemaspy)
5. [Step 2: Idempotent Reveal Guard & Scenes Pairing (`backend/services/reveal_guard.py`)](#5-step-2-idempotent-reveal-guard--scenes-pairing-backendservicesreveal_guardpy)
6. [Step 3: Reveals Router (`/status` & `/demo-fast-forward`) (`backend/routers/reveals.py`)](#6-step-3-reveals-router-status--demo-fast-forward-backendroutersrevealspy)
7. [Step 4: Server-Synced Countdown Hook (`dashboard/hooks/useCountdown.ts`)](#7-step-4-server-synced-countdown-hook-dashboardhooksusecountdownts)
8. [Step 5: Countdown, Presenter Time-Warp & 3D Card-Flip UI (`dashboard/components/reveal/`)](#8-step-5-countdown-presenter-time-warp--3d-card-flip-ui-dashboardcomponentsreveal)
9. [Step 6: Reveal Guard Unit & Integration Tests (`backend/tests/test_reveal_guard.py`)](#9-step-6-reveal-guard-unit--integration-tests-backendteststest_reveal_guardpy)
10. [Phase 6 Verification Checklist & Exit Gate](#10-phase-6-verification-checklist--exit-gate)

---

## 1. Phase 6 Objectives & T-45 Unveil Mechanics

The signature product moment of **Swiggy MysteryTable** happens at **T-45 minutes** before the reservation slot:

1. **Strict Server-Side T-45 Enforcement (`reveal_guard.py`):** Client clocks cannot spoof early reveals. Only when `server_now >= mystery_matches.reveal_at` (or when the authenticated presenter invokes `/demo-fast-forward` in demo mode) does FastAPI decrypt `encrypted_venue_payload`.
2. **Idempotent Multi-Client Execution:** When 4–8 squad browsers hit `T-45:00` simultaneously, all clients poll or react at once. `reveal_guard.py` uses an atomic database check/lock so `decrypt_venue_payload` and **Swiggy Scenes MCP (`discover_events`)** execute **once**, and every subsequent caller receives the cached unveiled record.
3. **Contextual Swiggy Scenes Cross-Sell:** At the exact moment of reveal, FastAPI calls `scenes_tools.discover_nearby_events` centered on the revealed restaurant's true coordinates (`exact_lat`, `exact_lng`) for the evening window (`18:00–22:30`), attaching a nearby open-mic, gig, or screening.
4. **Demo-Ready Time-Warp Simulator:** During the 2-minute hackathon video, `DemoTimeWarpBar.tsx` lets the presenter fast-forward the clock to `T-45:00`, triggering the real backend reveal + Scenes MCP trace + synchronized **Framer Motion 3D card flip** across all open squad browser tabs simultaneously.

*(Note: Phase 7 builds out the rich Leaflet pin-drop map `BlurredRadiusMap.tsx`, scannable `QrRedemptionPass.tsx`, `ScenesCrossSellCard.tsx`, and runs `phase6_7_reveal_flow.spec.ts` across the combined Phases 6–7 surface.)*

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `backend/models/schemas.py` | Update | Add `RevealedVenueView`, `RevealedPassOut`, `RevealStatusResponse` |
| `backend/services/reveal_guard.py` | Create | Atomic T-45 time guard, AES-GCM payload decryption, Scenes MCP `discover_events` trigger, Realtime `PASS_REVEALED` broadcast |
| `backend/routers/reveals.py` | Create | `GET /api/reveals/{room_code}/status` and `POST /api/reveals/{room_code}/demo-fast-forward` |
| `backend/main.py` | Update | Mount `reveals.router` under `/api/reveals` |
| `dashboard/types/squad.ts` | Update | Add `RevealedPassOut`, `RevealedVenue`, `RevealStatusResponse` |
| `dashboard/lib/apiClient.ts` | Update | Add `fetchRevealStatus(roomCode)` and `triggerDemoFastForward(roomCode)` |
| `dashboard/hooks/useCountdown.ts` | Create | Server-offset-corrected countdown timer (`HH:MM:SS`) + T-45 auto-trigger + Time-Warp visual acceleration |
| `dashboard/hooks/useSquadRealtime.ts` | Update | Listen for `PASS_REVEALED` Realtime broadcast and refresh room state immediately |
| `dashboard/components/reveal/MysteryCountdown.tsx` | Create | Locked mystery countdown display, clue pills, and `"Time Until Unveil"` pulse indicator |
| `dashboard/components/reveal/DemoTimeWarpBar.tsx` | Create | Subtle presenter bar (`Fast-Forward Clock to T-45:00`) gated by `NEXT_PUBLIC_ENABLE_DEMO_CONTROLS` |
| `dashboard/components/reveal/RevealCardFlip.tsx` | Create | Framer Motion 3D `rotateY` card-flip container revealing restaurant identity, fixed Veg/NV combos, and Phase 7 slots |
| `dashboard/app/squad/[roomCode]/page.tsx` | Update | Render `MysteryCountdown` + `DemoTimeWarpBar` when `MYSTERY_LOCKED`, and flip to `RevealCardFlip` when `UNVEILED_T45` |
| `backend/tests/test_reveal_guard.py` | Create | Pytest tests verifying pre-T-45 reveal rejection, idempotent reveal, Scenes MCP trigger, and demo fast-forward guard |

---

## 3. Synchronized T-45 Reveal & Scenes Pairing Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Host as Browser A (Presenter / Host)
    actor Friend as Browser B (Squad Member)
    participant API as FastAPI (routers/reveals.py)
    participant Guard as reveal_guard.py
    participant Crypto as clue_masker.py
    participant Scenes as Swiggy Scenes MCP
    participant RT as Supabase Realtime

    Note over Host,Friend: Room status = MYSTERY_LOCKED (Countdown active)

    Host->>API: POST /api/reveals/MYST-4821/demo-fast-forward
    API->>Guard: execute_reveal(room_code, force_time_warp=True)
    Guard->>Guard: Check is_revealed == False (Idempotency guard)
    Guard->>Crypto: decrypt_venue_payload(encrypted_venue_payload)
    Crypto-->>Guard: True venue name, address, exact_lat, exact_lng, combos

    Guard->>Scenes: discover_nearby_events(exact_lat, exact_lng, after="18:00")
    Scenes-->>Guard: Top nearby evening event (logged to mcp_trace_logs)

    Guard->>Guard: Persist is_revealed=True, status=UNVEILED_T45, scenes_event_payload
    Guard->>RT: Broadcast PASS_REVEALED on room:MYST-4821

    par Synchronized UI Flip
        RT-->>Host: PASS_REVEALED -> Fetch RevealedPassOut -> 3D Card Flip
        RT-->>Friend: PASS_REVEALED -> Fetch RevealedPassOut -> 3D Card Flip
    end
```

---

## 4. Step 1: Reveal Schemas (`backend/models/schemas.py`)

Append Phase 6 reveal models to `backend/models/schemas.py`:

```python
class RevealedVenueView(BaseModel):
    venue_id: str
    name: str
    rating: float
    address: str
    locality: str
    lat: float
    lng: float
    distance_km: float


class RevealedPassOut(BaseModel):
    mystery_token: str
    venue: RevealedVenueView
    veg_count: int
    non_veg_count: int
    veg_combo_items: list[str]
    non_veg_combo_items: list[str]
    estimated_retail_value_inr: int
    paid_per_head_inr: int
    qr_payload: str
    paired_scenes_event: ScenesEvent | None = None


class RevealStatusResponse(BaseModel):
    room_code: str
    status: str
    is_revealed: bool
    reveal_at: str
    slot_time: str
    server_time: str
    seconds_remaining: int
    revealed_pass: RevealedPassOut | None = None
```

---

## 5. Step 2: Idempotent Reveal Guard & Scenes Pairing (`backend/services/reveal_guard.py`)

Implement `reveal_guard.py` with strict concurrency safety:

### 5.1 `async def get_or_trigger_reveal(room_code: str, force_time_warp: bool = False) -> RevealStatusResponse`
1. Fetch `squad_rooms`, `squad_members`, and `mystery_matches` via `supabase_admin`.
2. Verify `room.status in ("MYSTERY_LOCKED", "UNVEILED_T45", "CHECKED_IN")` (cannot reveal an unpaid `LOBBY_OPEN` or `PAYMENT_HOLD` room — returns `409 SQUAD_PAYMENT_INCOMPLETE`).
3. **Already Unveiled Short-Circuit (`is_revealed == True`):**
   - Decrypt `encrypted_venue_payload`, attach saved `scenes_event_payload` and `qr_payload`, and return `RevealStatusResponse(is_revealed=True, seconds_remaining=0, revealed_pass=...)`.
4. **Time Gate Evaluation:**
   - Compute `seconds_remaining = max(0, int((reveal_at - server_now).total_seconds()))`.
   - If `seconds_remaining > 0` and not `force_time_warp`:
     - Return `RevealStatusResponse(is_revealed=False, seconds_remaining=seconds_remaining, revealed_pass=None)`.
5. **Atomic Reveal Execution (`force_time_warp == True` or `seconds_remaining == 0`):**
   - If `force_time_warp`: confirm `settings.ENABLE_DEMO_CONTROLS` (or `ENABLE_DEMO_STUDENT_BYPASS`) is enabled (`403 DEMO_CONTROLS_DISABLED` otherwise), and update `reveal_at = server_now`.
   - Conditional update guard (`UPDATE mystery_matches SET is_revealed = true WHERE room_id = ... AND is_revealed = false RETURNING *`):
     - If 0 rows updated (another concurrent request won the race): re-fetch and return the saved unveiled record!
   - Decrypt `encrypted_venue_payload` via `clue_masker.decrypt_venue_payload`.
   - Call `scenes_tools.discover_nearby_events(lat=venue.lat, lng=venue.lng, date_str=slot_date, room_id=room.id)` -> logs `discover_events` to `mcp_trace_logs`.
   - Select top nearby event (`paired_scenes_event = events[0] if events else None`).
   - Persist `scenes_event_payload` and update `squad_rooms.status = "UNVEILED_T45"`.
   - Broadcast `PASS_REVEALED` and `MCP_TRACE_APPENDED` on `room:{room_code}`.
   - Return populated `RevealStatusResponse`.

---

## 6. Step 3: Reveals Router (`/status` & `/demo-fast-forward`) (`backend/routers/reveals.py`)

Create `backend/routers/reveals.py` and mount under `/api/reveals` in `backend/main.py`:

1. **`GET /api/reveals/{room_code}/status`** (requires `Depends(require_verified_student)`):
   - Confirms caller is a member of `room_code`.
   - Calls `reveal_guard.get_or_trigger_reveal(room_code, force_time_warp=False)`.
   - Automatically triggers the reveal the instant `server_now >= reveal_at`.
2. **`POST /api/reveals/{room_code}/demo-fast-forward`** (requires `Depends(require_verified_student)`):
   - Confirms caller is a member of `room_code`.
   - Verifies room is `MYSTERY_LOCKED` (returns `409` if unpaid).
   - Calls `reveal_guard.get_or_trigger_reveal(room_code, force_time_warp=True)`.
   - Returns the unveiled `RevealStatusResponse` while Realtime simultaneously flips every other squad member's screen.

---

## 7. Step 4: Server-Synced Countdown Hook (`dashboard/hooks/useCountdown.ts`)

Implement `useCountdown({ revealAt, serverTime, isRevealed, onReachZero })`:

1. **Clock Skew Compensation:**
   - On mount/update of `serverTime`, compute `offsetMs = new Date(serverTime).getTime() - Date.now()`.
   - Calculate remaining time using `new Date(revealAt).getTime() - (Date.now() + offsetMs)`.
2. **1-Second Interval Tick:**
   - Formats `hours`, `minutes`, `seconds` (`00:45:00` style padded strings) + `totalSecondsRemaining`.
   - When `totalSecondsRemaining === 0` and `!isRevealed`, invokes `onReachZero()` once (debounced/guarded with a `hasTriggeredRef`) to call `GET /api/reveals/{roomCode}/status`.
3. **Time-Warp Animation Helper:**
   - Exposes `triggerVisualWarp()` used right before/during `/demo-fast-forward` so judges watch the countdown visibly zip down to `00:00:00` (T-45:00 mark reached) right as the 3D card flips!

---

## 8. Step 5: Countdown, Presenter Time-Warp & 3D Card-Flip UI (`dashboard/components/reveal/`)

### 8.1 `dashboard/components/reveal/MysteryCountdown.tsx`
- Renders when `room.status === "MYSTERY_LOCKED"` and `!is_revealed`:
  - Digital countdown display (`data-testid="countdown-timer"`, tabular monospace digits).
  - Subtitle: *"Venue unveils 45 mins before your {slotTimeFormatted} slot"*.
  - Locked badge: `"Prepaid ₹{budget_tier_inr} All-Inclusive • {pax} Friends Locked"`.
  - Non-identifying clue chips + slot placeholder for `BlurredRadiusMap` (mounted in Phase 7) + `ReRollButton` (auto-disables at T-45).

### 8.2 `dashboard/components/reveal/DemoTimeWarpBar.tsx`
- Rendered only when `process.env.NEXT_PUBLIC_ENABLE_DEMO_CONTROLS === "true"` and `room.status === "MYSTERY_LOCKED"`.
- Compact dark presenter pill (`data-testid="demo-time-warp-bar"`):
  - Label: `"Simulator Controls"`
  - Button (`data-testid="time-warp-btn"`): `"Fast-Forward Clock to T-45:00"`
  - Disables with spinner `"Unveiling Mystery & Pairing Scenes..."` while `triggerDemoFastForward` runs.

### 8.3 `dashboard/components/reveal/RevealCardFlip.tsx`
- Uses **Framer Motion** (`motion.div` with `perspective: 1200`, `transformStyle: "preserve-3d"`, `animate={{ rotateY: isRevealed ? 180 : 0 }}`, `transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}`):
  - **Front Face (Sealed Mystery Card):** Shows mystery emblem, clues, and countdown.
  - **Back Face (Unveiled Reveal Card, `data-testid="revealed-venue-card"`):**
    - Restaurant name (`venue.name`), rating badge (`4.4★`), full address, distance (`3.1 km`).
    - **All-Inclusive Paid Combo Checklist:** Clear Veg & Non-Veg item breakdown + `"Paid in Full • ₹0 Due at Table"` stamp.
    - Mount points (placeholders in Phase 6, completed in Phase 7) for:
      - Exact Pin Map (`BlurredRadiusMap`)
      - Scannable QR Check-In Pass (`QrRedemptionPass`)
      - Paired Swiggy Scenes Event (`ScenesCrossSellCard`)

---

## 9. Step 6: Reveal Guard Unit & Integration Tests (`backend/tests/test_reveal_guard.py`)

Write `pytest` tests verifying server-side reveal security and idempotency:

1. `test_status_blocks_early_reveal`:
   - Room is `MYSTERY_LOCKED` with `reveal_at = now + 2 hours`.
   - `GET /api/reveals/{room_code}/status` returns `is_revealed: False`, `revealed_pass: None`, and `seconds_remaining > 7000`.
2. `test_status_auto_reveals_when_t45_reached`:
   - Set `reveal_at = now - 5 seconds`.
   - `GET /api/reveals/{room_code}/status` decrypts venue, calls `discover_nearby_events` once, sets `is_revealed: True`, and returns `RevealedPassOut`.
3. `test_concurrent_reveal_is_idempotent`:
   - Fire two concurrent `get_or_trigger_reveal` calls -> assert `discover_events` MCP is called only once and both calls return identical `RevealedPassOut`.
4. `test_demo_fast_forward_requires_locked_payment`:
   - Calling `POST /demo-fast-forward` on a `PAYMENT_HOLD` or `LOBBY_OPEN` room returns `409 SQUAD_PAYMENT_INCOMPLETE`.
5. `test_demo_fast_forward_triggers_scenes_mcp_and_broadcast`:
   - Calling `POST /demo-fast-forward` on `MYSTERY_LOCKED` executes `discover_events`, logs trace, updates `UNVEILED_T45`, and broadcasts `PASS_REVEALED`.

---

## 10. Phase 6 Verification Checklist & Exit Gate

### 10.1 Verification Commands
1. Run backend tests:
   ```bash
   cd backend
   source .venv/bin/activate
   pytest tests/test_reveal_guard.py -v
   ```
2. Typecheck dashboard:
   ```bash
   cd dashboard && npx tsc --noEmit
   ```
3. Manual two-tab sanity check before Phase 7 visual components:
   - Lock a 2-person squad room (`MYSTERY_LOCKED`), click `"Fast-Forward Clock to T-45:00"` in Tab A, and confirm both Tab A and Tab B execute the 3D card flip and display the revealed restaurant name + fixed combo breakdown.

### 10.2 Phase 6 Exit Criteria (Must Pass Before Phase 7)
- [ ] `reveal_guard.py` strictly withholds venue decryption until `now >= reveal_at` or authorized `/demo-fast-forward`.
- [ ] Reveal execution is idempotent across concurrent squad requests and invokes Swiggy Scenes MCP `discover_events` once.
- [ ] `useCountdown.ts` compensates for client clock skew using `server_time`.
- [ ] `DemoTimeWarpBar.tsx` triggers synchronized Framer Motion `RevealCardFlip` across all connected squad sessions via Supabase Realtime.
- [ ] `pytest tests/test_reveal_guard.py` and all prior tests pass cleanly.
