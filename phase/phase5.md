# Phase 5: Per-Head Pass Checkout, 15-Min Hold & Re-Roll Guardrails

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Prepaid per-head pass locking (`/lock-pass`), 15-minute partial payment hold, HMAC QR signature generation, monthly Re-Roll Token (`/reroll`), closed-loop DineCash fallback (`/cancel`), `PassCheckoutModal.tsx` & `ReRollButton.tsx`, and Phase 5 Playwright suite (`phase5_pass_reroll.spec.ts`)  
**Prerequisites:** Phase 4 completed (`POST /api/squads/{room_code}/match` working, `mystery_matches` sealed, `phase3_4_mcp_match.spec.ts` passing)  
**Aligned Structure:** `backend/routers/squads.py` + `backend/services/clue_masker.py` + `dashboard/components/checkout/` (`PassCheckoutModal.tsx`, `ReRollButton.tsx`) + `e2e/tests/phase5_pass_reroll.spec.ts`

---

## Table of Contents

1. [Phase 5 Objectives & Economic Guardrails](#1-phase-5-objectives--economic-guardrails)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Pass Locking & Re-Roll State Machine](#3-pass-locking--re-roll-state-machine)
4. [Step 1: QR HMAC Signing & Checkout Schemas (`backend/`)](#4-step-1-qr-hmac-signing--checkout-schemas-backend)
5. [Step 2: `/lock-pass`, `/reroll` & `/cancel` Endpoints (`backend/routers/squads.py`)](#5-step-2-lock-pass-reroll--cancel-endpoints-backendrouterssquadspy)
6. [Step 3: Checkout Modal & Re-Roll UI (`dashboard/components/checkout/`)](#6-step-3-checkout-modal--re-roll-ui-dashboardcomponentscheckout)
7. [Step 4: Squad Room & Realtime Wiring (`dashboard/`)](#7-step-4-squad-room--realtime-wiring-dashboard)
8. [Step 5: Backend Guardrail Tests & Phase 5 Playwright Suite (`e2e/`)](#8-step-5-backend-guardrail-tests--phase-5-playwright-suite-e2e)
9. [Phase 5 Verification Checklist & Exit Gate](#9-phase-5-verification-checklist--exit-gate)

---

## 1. Phase 5 Objectives & Economic Guardrails

Removing **bill anxiety** requires upfront all-inclusive settlement, while protecting partner restaurants requires strict **anti-spoiler / anti-no-show** rules:

1. **Zero Bill-Split Friction (`All-Inclusive Prepaid Lock`):** Each squad member pays only their fixed per-head share (`₹199`, `₹299`, or `₹399`, explicitly displaying *"Includes GST & taxes — ₹0 due at restaurant"*).
2. **15-Minute Partial Payment Hold (`PAYMENT_HOLD`):** When Friend #1 pays, a 15-minute countdown starts for remaining members so dead tables aren't locked indefinitely if someone flakes. Once every joined member pays, the room transitions to `MYSTERY_LOCKED` and signs the table QR pass.
3. **1 Free Monthly Re-Roll Token (Pre-T-45 Only):** Hesitant squads can re-roll once per calendar month **before** T-45 reveal—excluding the previously matched restaurant and re-running live Dineout yield matching without ever exposing the skipped venue's name.
4. **Closed-Loop DineCash Fallback (Pre-T-45 Only):** If a squad cancels prior to T-45 without re-rolling, prepaid amounts convert to **Swiggy DineCash** (90% value minus 10% convenience fee) so demand remains inside Swiggy.
5. **Strict Post-Reveal Lock:** Once `now >= reveal_at` (or `is_revealed == True`), both Re-Roll and DineCash cancellation are strictly disabled (`409 POST_REVEAL_LOCKED`).

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `backend/models/schemas.py` | Update | Add `LockPassRequest`, `LockPassResponse`, `ReRollResponse`, `CancelDineCashResponse` |
| `backend/services/clue_masker.py` | Update | Add `generate_qr_signature(room_code, pax, veg_count, non_veg_count, tier_inr)` (`HMAC-SHA256`) |
| `backend/routers/squads.py` | Update | Implement `POST /lock-pass`, `POST /reroll`, `POST /cancel`, and 15-min hold expiry check |
| `dashboard/lib/apiClient.ts` | Update | Add `lockSquadPass(roomCode, paymentMethod)`, `rerollMysteryMatch(roomCode)`, `cancelToDineCash(roomCode)` |
| `dashboard/hooks/useSquadRealtime.ts` | Update | Handle `PAYMENT_UPDATED` and `MATCH_REROLLED` Realtime events |
| `dashboard/components/checkout/PassCheckoutModal.tsx` | Create | Simulated UPI / Swiggy Pay all-inclusive checkout modal with live squad payment tally |
| `dashboard/components/checkout/ReRollButton.tsx` | Create | Monthly Re-Roll Token action button + confirmation dialog + post-T-45 lock state |
| `dashboard/app/squad/[roomCode]/page.tsx` | Update | Mount checkout bar, 15-minute hold banner, `PassCheckoutModal`, and `ReRollButton` for `YIELD_MATCHED` / `PAYMENT_HOLD` / `MYSTERY_LOCKED` |
| `backend/tests/test_pass_guardrails.py` | Create | Pytest tests verifying Re-Roll exclusion, token exhaustion, hold expiry, and `409 POST_REVEAL_LOCKED` |
| `e2e/tests/phase5_pass_reroll.spec.ts` | Create | Multi-browser Playwright E2E test for per-head pass locking, hold state, and Re-Roll Token flow |

---

## 3. Pass Locking & Re-Roll State Machine

```mermaid
stateDiagram-v2
    [*] --> YIELD_MATCHED: Phase 4 Match Complete
    YIELD_MATCHED --> PAYMENT_HOLD: First member calls /lock-pass (hold_expires_at = now + 15m)

    PAYMENT_HOLD --> PAYMENT_HOLD: Next member calls /lock-pass (paid < total)
    PAYMENT_HOLD --> LOBBY_OPEN: 15-min hold expires (pending payments refunded)
    PAYMENT_HOLD --> MYSTERY_LOCKED: All active members paid (QR HMAC signed)

    MYSTERY_LOCKED --> MYSTERY_LOCKED: /reroll before T-45 (venue excluded, new match sealed, token -1)
    MYSTERY_LOCKED --> CANCELLED_DINECASH: /cancel before T-45 (90% credited to DineCash)
    MYSTERY_LOCKED --> UNVEILED_T45: Clock reaches T-45:00 (Re-Roll & Cancel blocked)
```

---

## 4. Step 1: QR HMAC Signing & Checkout Schemas (`backend/`)

### 4.1 `backend/services/clue_masker.py`
Add deterministic HMAC signing for the table check-in QR pass (kept hidden on the server until Phase 6 unveils the pass):

```python
def build_signed_qr_payload(
    room_code: str,
    pax_count: int,
    veg_count: int,
    non_veg_count: int,
    budget_tier_inr: int,
) -> tuple[str, str]:
    raw = f"MYST|{room_code}|{pax_count}PAX|{veg_count}V{non_veg_count}NV|{budget_tier_inr}"
    sig = hmac.new(
        settings.QR_SIGNING_SECRET.encode("utf-8"),
        raw.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:12]
    return f"{raw}|{sig}", sig
```

### 4.2 `backend/models/schemas.py`
Add Phase 5 checkout & guardrail schemas:

```python
class LockPassRequest(BaseModel):
    payment_method: Literal["SWIGGY_UPI", "SIMULATED_UPI"] = "SIMULATED_UPI"


class LockPassResponse(BaseModel):
    room_code: str
    status: str
    paid_count: int
    total_members: int
    hold_expires_at: str | None = None
    member_payment_status: str
    paid_amount_inr: int


class ReRollResponse(BaseModel):
    room_code: str
    tokens_remaining: int
    mystery_match: MaskedMatchView


class CancelDineCashResponse(BaseModel):
    room_code: str
    status: str
    credited_dinecash_inr: int
    new_dinecash_balance_inr: int
```

---

## 5. Step 2: `/lock-pass`, `/reroll` & `/cancel` Endpoints (`backend/routers/squads.py`)

### 5.1 Lazy Hold Expiry Guard
Create a shared helper `enforce_hold_expiry_if_needed(room, supabase_admin)` called at the top of `GET /api/squads/{room_code}` and `POST /lock-pass`:
- If `room.status == "PAYMENT_HOLD"` and `room.hold_expires_at` is in the past:
  - Reset `squad_members` `payment_status = "REFUNDED"`, `paid_amount_inr = 0`.
  - Delete stale `mystery_matches` row and reset `squad_rooms.status = "LOBBY_OPEN"`, `hold_expires_at = None`.
  - Broadcast `ROOM_UPDATED` and raise `409 HOLD_EXPIRED` if called from `/lock-pass`.

### 5.2 `POST /api/squads/{room_code}/lock-pass`
Requires `Depends(require_verified_student)`:
1. Verify `current_student` is a member of `room_code` and `room.status in ("YIELD_MATCHED", "PAYMENT_HOLD")`.
2. **Idempotency:** If member already has `payment_status == "PAID"`, return current `LockPassResponse` cleanly (`200 OK`) without double-charging.
3. Update member row: `payment_status = "PAID"`, `paid_amount_inr = room.budget_tier_inr`, `paid_at = now`.
4. Count `paid_count` across `squad_members`:
   - If `paid_count < len(members)`:
     - Keep/set `squad_rooms.status = "PAYMENT_HOLD"`.
     - If `hold_expires_at is None`, set `hold_expires_at = now + timedelta(minutes=15)`.
   - If `paid_count == len(members)`:
     - Set `squad_rooms.status = "MYSTERY_LOCKED"`, `hold_expires_at = None`.
     - Generate `qr_signature` via `build_signed_qr_payload(...)` and store on `mystery_matches.qr_signature`.
5. Broadcast `PAYMENT_UPDATED` on `room:{room_code}`.
6. Return `LockPassResponse`.

### 5.3 `POST /api/squads/{room_code}/reroll`
Requires `Depends(require_verified_student)`:
1. Verify `room.status in ("YIELD_MATCHED", "PAYMENT_HOLD", "MYSTERY_LOCKED")` and `mystery_match.is_revealed is False`.
2. **T-45 Guardrail:** If `datetime.now(timezone.utc) >= reveal_at`: raise HTTP `409 POST_REVEAL_LOCKED`.
3. **Monthly Token Check & Calendar Rollover:**
   - Compute `current_month = datetime.now(timezone.utc).strftime("%Y-%m")`.
   - If `current_student.reroll_month_key != current_month`, reset `monthly_rerolls_remaining = 1` and update `reroll_month_key = current_month`.
   - If `monthly_rerolls_remaining < 1`: raise HTTP `409 NO_REROLL_TOKENS`.
4. **Exclude Prior Venue & Re-Match:**
   - Append `mystery_match.matched_venue_id` to `squad_rooms.excluded_venue_ids`.
   - Re-run `yield_matcher.run_yield_match(...)` passing updated `excluded_venue_ids`.
   - If `NoEligibleVenuesError`: do **not** decrement the user's Re-Roll Token; return `422 NO_ALTERNATIVE_VENUES`.
5. **Commit Atomically:**
   - Decrement `student_profiles.monthly_rerolls_remaining` by `1`.
   - Update `mystery_matches` with new `mystery_token`, `matched_venue_id`, `encrypted_venue_payload`, `public_clues`, `blurred_zone`, and refreshed `qr_signature` (if already `MYSTERY_LOCKED`).
   - Broadcast `MATCH_REROLLED` on `room:{room_code}`.
   - Return `ReRollResponse` with updated `tokens_remaining` and new `MaskedMatchView`.

### 5.4 `POST /api/squads/{room_code}/cancel`
Requires `Depends(require_verified_student)`:
1. Enforce `now < reveal_at` and `is_revealed is False` (otherwise `409 POST_REVEAL_LOCKED`).
2. Credit each paid member's `student_profiles.dinecash_balance_inr += round(paid_amount_inr * 0.90)` (10% cancellation fee retained inside Swiggy).
3. Update `squad_rooms.status = "CANCELLED_DINECASH"` and broadcast `ROOM_UPDATED`.

---

## 6. Step 3: Checkout Modal & Re-Roll UI (`dashboard/components/checkout/`)

### 6.1 `dashboard/components/checkout/PassCheckoutModal.tsx`
- Triggered by `"Lock My Share (₹199)"` button when `room.status` is `YIELD_MATCHED` or `PAYMENT_HOLD` and current member's `payment_status !== "PAID"`.
- Displays:
  - **All-Inclusive Price Summary:** `₹{budget_tier_inr} Total (GST & Taxes Included • ₹0 Due at Table)`.
  - **Dietary Confirmation:** Shows user's locked meal allocation (`1x Veg Tasting Combo` or `1x Non-Veg Tasting Combo`).
  - **Non-Refundable Policy Notice:** *"Prepaid pass locks permanently 45 mins before dining. 1 free monthly Re-Roll available prior to reveal."*
  - **1-Tap Simulated Payment Action (`data-testid="confirm-pay-btn"`):** Calls `lockSquadPass(roomCode)`, disables double-submit, closes modal on `200 OK`, and shows `"My Share Locked"` emerald confirmation badge.

### 6.2 `dashboard/components/checkout/ReRollButton.tsx`
- Visible when `mystery_match && !mystery_match.is_revealed`.
- Displays remaining monthly tokens: `"Re-Roll Mystery Venue (1 Free Left)"` (`data-testid="reroll-btn"`).
- Opens lightweight confirmation popover: *"Swap to a different hidden cafe matching your squad? Uses 1 monthly Re-Roll Token."*
- Disabled automatically with `"Locked at T-45"` or `"0 Monthly Re-Rolls Left"` when exhausted or post-reveal.

---

## 7. Step 4: Squad Room & Realtime Wiring (`dashboard/`)

Update `dashboard/hooks/useSquadRealtime.ts` and `dashboard/app/squad/[roomCode]/page.tsx`:
- Subscribe to `PAYMENT_UPDATED` and `MATCH_REROLLED` broadcast events -> re-fetch `fetchSquadState(roomCode)` and `fetchCurrentStudent()` (so `monthly_rerolls_remaining` updates in `Navbar` immediately).
- Render a live **Squad Payment Progress Bar** (`data-testid="payment-progress"`):
  - `YIELD_MATCHED`: `"0 / 2 Paid — Pay per-head share to lock table"`
  - `PAYMENT_HOLD`: `"1 / 2 Paid — Hold expires in 14:52"` (amber countdown banner)
  - `MYSTERY_LOCKED`: `"2 / 2 Paid — Mystery Pass Locked!"` (emerald banner + countdown card ready for Phase 6)

---

## 8. Step 5: Backend Guardrail Tests & Phase 5 Playwright Suite (`e2e/`)

### 8.1 Backend Unit Tests (`backend/tests/test_pass_guardrails.py`)
1. `test_reroll_blocked_after_t45`: mock `reveal_at = now - 1 minute` -> `POST /reroll` returns `409 POST_REVEAL_LOCKED`.
2. `test_reroll_excludes_previous_venue_and_decrements_token`: verifies `matched_venue_id` is added to `excluded_venue_ids`, new `mystery_token` differs, and second re-roll returns `409 NO_REROLL_TOKENS`.
3. `test_hold_expiry_resets_to_lobby_open`: mock `hold_expires_at = now - 1 minute` -> state transitions back to `LOBBY_OPEN`.
4. `test_qr_hmac_signature_tamper_detection`: verifies signature changes if pax count or budget tier is modified.

### 8.2 Playwright E2E Test (`e2e/tests/phase5_pass_reroll.spec.ts`)
1. **Two-Browser Per-Head Checkout:**
   - Setup matched `₹199` room with Student A (`pageA`) and Student B (`pageB`).
   - `pageA` clicks `"Lock My Share (₹199)"` -> `[data-testid="confirm-pay-btn"]`.
   - Assert **both** `pageA` and `pageB` display `1 / 2 Paid` and `PAYMENT_HOLD` 15-minute hold banner.
   - `pageB` clicks `"Lock My Share (₹199)"` -> `[data-testid="confirm-pay-btn"]`.
   - Assert **both** `pageA` and `pageB` transition to `MYSTERY_LOCKED` (`2 / 2 Paid`) in real time!
2. **Pre-T-45 Monthly Re-Roll Flow:**
   - Record initial clue text and `mystery_token` on `pageA`.
   - Click `[data-testid="reroll-btn"]` and confirm swap.
   - Assert `mystery_token` changes, updated clues sync to `pageB`, and `[data-testid="reroll-btn"]` updates to `0 Monthly Re-Rolls Left` and disables.

---

## 9. Phase 5 Verification Checklist & Exit Gate

### 9.1 Verification Commands
1. Run backend tests:
   ```bash
   cd backend
   source .venv/bin/activate
   pytest tests/test_mcp_connectors.py tests/test_clue_masker.py tests/test_pass_guardrails.py -v
   ```
2. Typecheck dashboard:
   ```bash
   cd dashboard && npx tsc --noEmit
   ```
3. Run Playwright E2E suite (`phases 0–5`):
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts tests/phase1_auth_gate.spec.ts tests/phase2_realtime_lobby.spec.ts tests/phase3_4_mcp_match.spec.ts tests/phase5_pass_reroll.spec.ts
   ```

### 9.2 Phase 5 Exit Criteria (Must Pass Before Phase 6)
- [ ] Per-head prepaid pass locking transitions `YIELD_MATCHED` -> `PAYMENT_HOLD` (15-min timer) -> `MYSTERY_LOCKED` across all connected squad sessions.
- [ ] HMAC-SHA256 `qr_signature` is generated upon full squad lock and stored server-side.
- [ ] Pre-T-45 Re-Roll swaps to a strictly different hidden cafe, decrements `monthly_rerolls_remaining`, and blocks 2nd re-roll (`409`).
- [ ] Pre-T-45 DineCash conversion and post-T-45 `409 POST_REVEAL_LOCKED` guardrails pass unit tests.
- [ ] `phase5_pass_reroll.spec.ts` and all prior Playwright suites pass cleanly.
