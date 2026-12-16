# Phase 4: AI Yield Matcher, Clue Masking Vault & `/match` Endpoint

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Off-peak yield scoring & Gemini 2.5 Flash combo synthesis (`yield_matcher.py`), AES-GCM venue vault + clue redaction + coordinate jittering (`clue_masker.py`), FastAPI `POST /api/squads/{room_code}/match` & `GET /api/squads/{room_code}` (`routers/squads.py`), dashboard Match trigger wiring, and Phase 3–4 Playwright E2E suite (`phase3_4_mcp_match.spec.ts`)  
**Prerequisites:** Phase 3 completed (`dineout_tools.py`, `scenes_tools.py`, `trace_logger.py`, and `test_mcp_connectors.py` passing)  
**Aligned Structure:** `backend/services/yield_matcher.py` + `backend/services/clue_masker.py` + `backend/routers/squads.py` + `dashboard/components/lobby/SquadLobby.tsx` + `e2e/tests/phase3_4_mcp_match.spec.ts`

---

## Table of Contents

1. [Phase 4 Objectives & Zero-Spoiler Guarantees](#1-phase-4-objectives--zero-spoiler-guarantees)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [End-to-End Yield Matching & Sealing Pipeline](#3-end-to-end-yield-matching--sealing-pipeline)
4. [Step 1: Match Request/Response & LLM Schemas (`backend/models/schemas.py`)](#4-step-1-match-requestresponse--llm-schemas-backendmodelsschemaspy)
5. [Step 2: Clue Masker, AES-GCM Vault & Coordinate Jitter (`backend/services/clue_masker.py`)](#5-step-2-clue-masker-aes-gcm-vault--coordinate-jitter-backendservicesclue_maskerpy)
6. [Step 3: Yield Scorer & Gemini 2.5 Flash Synthesizer (`backend/services/yield_matcher.py`)](#6-step-3-yield-scorer--gemini-25-flash-synthesizer-backendservicesyield_matcherpy)
7. [Step 4: Squads Router & Match Endpoint (`backend/routers/squads.py`)](#7-step-4-squads-router--match-endpoint-backendrouterssquadspy)
8. [Step 5: Dashboard Lobby Wiring (`dashboard/`)](#8-step-5-dashboard-lobby-wiring-dashboard)
9. [Step 6: Unit Tests & Phase 3–4 Playwright E2E (`e2e/tests/phase3_4_mcp_match.spec.ts`)](#9-step-6-unit-tests--phase-34-playwright-e2e-e2etestsphase3_4_mcp_matchspects)
10. [Phase 4 Verification Checklist & Exit Gate](#10-phase-4-verification-checklist--exit-gate)

---

## 1. Phase 4 Objectives & Zero-Spoiler Guarantees

Phase 4 connects the realtime squad lobby (Phase 2) to the Swiggy Dineout MCP layer (Phase 3) through an intelligent, spoiler-proof backend pipeline:

1. **Autonomous Off-Peak Yield Matching:** Aggregates live squad inputs (`squad_size`, `veg_count`, `non_veg_count`, `budget_tier_inr`, `leading_vibe`, `slot_time`, `campus_lat/lng`) and scores real nearby restaurants from Swiggy Dineout MCP based on afternoon slot headroom, active offer margin, quality floor (`>= 4.2★`), and commute distance (`<= 5 km`).
2. **All-Inclusive Fixed Combo Synthesis:** Uses **Gemini 2.5 Flash** (structured JSON output) to translate menu/offer context into exact Veg and Non-Veg combo items priced strictly at `₹199`, `₹299`, or `₹399` all-inclusive.
3. **Cryptographic & Spatial Anti-Spoiler Sealing:**
   - Encrypts restaurant identity (`venue_id`, `name`, `address`, `exact_lat`, `exact_lng`, `combo_breakdown`) into `encrypted_venue_payload` (`AES-256-GCM`).
   - Runs a deterministic sanitizer over generated clues to guarantee zero venue names, street tokens, or trademarks leak.
   - Applies random `350m–650m` coordinate jittering to `blurred_zone` so users cannot find the restaurant at the center of the map circle.
4. **Synchronized Clue Reveal to Lobby:** Transitions `squad_rooms.status` from `LOBBY_OPEN` -> `YIELD_MATCHED` and notifies all connected squad members immediately.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `backend/models/schemas.py` | Update | Add `SynthesizedComboOutput`, `BlurredZone`, `MaskedMatchView`, `SquadStateOut`, `MatchTriggerResponse` |
| `backend/services/clue_masker.py` | Create | AES-256-GCM encrypt/decrypt vault, clue leak sanitizer, Haversine coordinate jittering, `mystery_token` generator |
| `backend/services/yield_matcher.py` | Create | Candidate filtering, composite yield scoring, Gemini 2.5 Flash combo synthesizer + offline deterministic fallback |
| `backend/routers/squads.py` | Create | `POST /api/squads/{room_code}/match` (host-only) and `GET /api/squads/{room_code}` (zero-spoiler state projection) |
| `backend/main.py` | Update | Register `squads.router` under `/api/squads` |
| `dashboard/types/squad.ts` | Update | Align frontend TypeScript interfaces with `SquadStateOut` & `MaskedMatchView` |
| `dashboard/lib/apiClient.ts` | Update | Add `matchMysteryTable(roomCode)` and `fetchSquadState(roomCode)` |
| `dashboard/components/lobby/SquadLobby.tsx` | Update | Wire `"Find Mystery Table"` CTA, loading steps, `422` fallback suggestion banner, and matched clues preview |
| `backend/tests/test_clue_masker.py` | Create | Pytest tests for AES-GCM round-trip, 1,000-run Monte Carlo coordinate jitter, and clue redaction |
| `e2e/tests/phase3_4_mcp_match.spec.ts` | Create | End-to-end test validating MCP trace generation, two-browser clue sync, and network zero-spoiler assertions |

---

## 3. End-to-End Yield Matching & Sealing Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor Host as Squad Host (Next.js)
    participant API as FastAPI (routers/squads.py)
    participant Matcher as yield_matcher.py
    participant MCP as Dineout MCP (Phase 3)
    participant LLM as Gemini 2.5 Flash
    participant Masker as clue_masker.py
    participant DB as Supabase (mystery_matches)

    Host->>API: POST /api/squads/MYST-4821/match (Bearer JWT)
    API->>API: Verify host_id == current_user & status == LOBBY_OPEN
    API->>Matcher: run_yield_match(room, members)

    Matcher->>MCP: search_restaurants_dineout(campus_lat, campus_lng, 5km)
    MCP-->>Matcher: Candidate restaurants
    Matcher->>MCP: parallel get_available_slots + get_restaurant_offers
    MCP-->>Matcher: Afternoon slots + active offers (logged to mcp_trace_logs)

    Matcher->>Matcher: Filter (>=4.2★, <=5km, slot open, not excluded) & score
    Matcher->>LLM: Synthesize ₹199/299/399 Veg+NV combo & non-spoiler clues
    LLM-->>Matcher: SynthesizedComboOutput (JSON)

    Matcher->>Masker: sanitize_clues() + jitter_coordinates() + encrypt_vault()
    Masker-->>Matcher: mystery_token, encrypted_venue_payload, blurred_zone, safe_clues
    Matcher->>DB: Insert mystery_matches + Update squad_rooms -> YIELD_MATCHED
    API-->>Host: 200 OK (Masked clues + blurred_zone ONLY — zero venue name/coords)
```

---

## 4. Step 1: Match Request/Response & LLM Schemas (`backend/models/schemas.py`)

Append these schemas to `backend/models/schemas.py`:

```python
class BlurredZone(BaseModel):
    anchor_lat: float
    anchor_lng: float
    radius_meters: int = 950


class SynthesizedComboOutput(BaseModel):
    veg_combo_items: list[str]
    non_veg_combo_items: list[str]
    estimated_retail_value_inr: int
    public_clues: list[str] = Field(min_length=2, max_length=4)
    cuisine_highlight_tags: list[str] = []


class MaskedMatchView(BaseModel):
    mystery_token: str
    is_revealed: bool = False
    reveal_at: str
    clues: list[str]
    cuisine_tags: list[str] = []
    estimated_retail_value_inr: int
    blurred_zone: BlurredZone


class SquadStateOut(BaseModel):
    room_id: str
    room_code: str
    host_id: str
    status: str
    campus_id: str
    squad_size: int
    budget_tier_inr: int
    vibe_tag: str
    slot_time: str
    hold_expires_at: str | None = None
    veg_count: int
    non_veg_count: int
    members: list[dict]
    mystery_match: MaskedMatchView | None = None
    revealed_pass: dict | None = None
    server_time: str
```

---

## 5. Step 2: Clue Masker, AES-GCM Vault & Coordinate Jitter (`backend/services/clue_masker.py`)

Implement four pure, unit-testable functions in `clue_masker.py`:

### 5.1 `encrypt_venue_payload(payload: dict) -> str` & `decrypt_venue_payload(token_blob: str) -> dict`
- Uses `cryptography.hazmat.primitives.ciphers.aead.AESGCM` with `settings.MYSTERY_VAULT_KEY` (decoded 32-byte key).
- Generates a fresh 12-byte `os.urandom(12)` nonce per encryption, prepends `nonce + ciphertext`, and returns `urlsafe_b64encode`.
- Decryption is strictly called only inside Phase 6 (`reveal_guard.py`) once `now >= reveal_at`.

### 5.2 `jitter_coordinates(exact_lat: float, exact_lng: float) -> BlurredZone`
- Samples `theta = secrets.SystemRandom().uniform(0, 2 * math.pi)` and `distance_m = secrets.SystemRandom().uniform(350.0, 650.0)`.
- Computes offset:
  - `delta_lat = (distance_m * math.cos(theta)) / 111_320.0`
  - `delta_lng = (distance_m * math.sin(theta)) / (111_320.0 * math.cos(math.radians(exact_lat)))`
- Returns `BlurredZone(anchor_lat=round(exact_lat + delta_lat, 6), anchor_lng=round(exact_lng + delta_lng, 6), radius_meters=950)`.
- Guarantees the true venue is strictly inside the 950m circle (`650m < 950m`) while never sitting at the geometric center (`350m` minimum displacement).

### 5.3 `sanitize_clues(raw_clues: list[str], venue_name: str, address: str, locality: str) -> list[str]`
- Extracts forbidden tokens (all alphanumeric words `len >= 4` from `venue_name` and `address`, excluding generic words like `"cafe"`, `"kitchen"`, `"road"`, `"block"`, `"bengaluru"`, `"coffee"`).
- Scans each clue case-insensitively with regex word-boundary and substring matching.
- If any forbidden token matches: redacts/replaces the clue with a safe fallback clue built from rating, commute time, and vibe tag so zero spoilers can ever survive an LLM slip.

### 5.4 `compute_reveal_at(slot_time: datetime, distance_km: float) -> datetime`
- Standard rule: `slot_time - timedelta(minutes=45)` (**T-45 reveal**).
- Commute-aware guardrail: if `distance_km > 3.5`, optionally reveal at `T-60` (configurable, defaulting to `T-45` for demo predictability).

---

## 6. Step 3: Yield Scorer & Gemini 2.5 Flash Synthesizer (`backend/services/yield_matcher.py`)

### 6.1 Candidate Filtering & Composite Scoring
1. Compute `veg_count`, `non_veg_count`, and `leading_vibe` (majority vote across `squad_members`, host tie-breaker) from current room state.
2. Call `dineout_tools.search_restaurants_dineout(campus_lat, campus_lng, radius_km=5.0, room_id=room_id)`.
3. Filter candidates meeting `rating >= 4.2`, `distance_km <= 5.0`, and `venue_id not in room.excluded_venue_ids`.
4. Take top 6 candidates and invoke `dineout_tools.fetch_candidates_slots_and_offers(...)` in parallel.
5. Keep candidates that have at least 1 available slot in the target afternoon window (`14:30–18:30`) accommodating `squad_size`.
6. If zero candidates remain -> raise `NoEligibleVenuesError` (mapped by `routers/squads.py` to HTTP `422 NO_ELIGIBLE_VENUES` with fallback hints).
7. Rank remaining candidates by weighted yield score:
   - `OfferHeadroom` (`0.35`): normalized `max_discount_pct / 50.0` (rewards restaurants already seeking off-peak traffic)
   - `VibeMatch` (`0.25`): `1.0` if `leading_vibe` overlaps venue tags/cuisines, else `0.4`
   - `RatingNorm` (`0.25`): `(rating - 4.0) / 1.0`
   - `ProximityNorm` (`0.15`): `1.0 - (distance_km / 5.0)`

### 6.2 Gemini 2.5 Flash Combo Synthesis
- Calls `google.genai.Client(api_key=settings.GEMINI_API_KEY).models.generate_content(...)` with:
  - `model=settings.GEMINI_MODEL` (`gemini-2.5-flash`)
  - `config=GenerateContentConfig(response_mime_type="application/json", response_schema=SynthesizedComboOutput, temperature=0.4)`
- Prompt provides **only** the winning candidate's cuisines, avg cost, active offer context, `budget_tier_inr`, `veg_count`, `non_veg_count`, `vibe_tag`, `distance_km`, and `rating`—and instructs the model to:
  1. Construct realistic Veg (`veg_count` servings) & Non-Veg (`non_veg_count` servings) combo items fitting `₹199` / `₹299` / `₹399` all-inclusive.
  2. Write 3 non-identifying clues (never mention the restaurant name, street, or neighborhood landmark).
- **Deterministic LLM Fallback:** If Gemini API key is missing or times out during offline tests, synthesize a clean template combo from the venue's `cuisines`, `rating`, and `distance_km` so the match endpoint remains 100% resilient.

---

## 7. Step 4: Squads Router & Match Endpoint (`backend/routers/squads.py`)

Create `backend/routers/squads.py` and mount in `backend/main.py` under `/api/squads`:

1. **`POST /api/squads/{room_code}/match`** (requires `Depends(require_verified_student)`):
   - Fetches room + members via `supabase_admin`.
   - Verifies `room.host_id == current_student.id` (returns `403 ONLY_HOST_CAN_MATCH` otherwise).
   - Verifies `room.status == "LOBBY_OPEN"` and `len(members) >= 2` (returns `409 INVALID_ROOM_STATE` / `422 MIN_SQUAD_SIZE_REQUIRED` otherwise).
   - Runs `yield_matcher.run_yield_match(...)`.
   - Inserts `mystery_matches` row and updates `squad_rooms.status = "YIELD_MATCHED"`.
   - Broadcasts `MATCH_READY` event to `room:{room_code}` via Supabase Realtime REST broadcast so all squad tabs update simultaneously.
   - Returns `SquadStateOut` (with `mystery_match` containing **only** masked clues, `blurred_zone`, `mystery_token`, and `reveal_at`).

2. **`GET /api/squads/{room_code}`** (requires `Depends(require_verified_student)`):
   - Verifies `current_student.id` is a member of `room_code` (`403 NOT_A_SQUAD_MEMBER` otherwise).
   - Loads `squad_rooms`, `squad_members` (with `display_name`), and `mystery_matches` via `supabase_admin`.
   - **Zero-Spoiler Gate:**
     - If `mystery_matches.is_revealed == False`: returns `mystery_match: MaskedMatchView` and `revealed_pass: None`.
     - If `mystery_matches.is_revealed == True` (Phase 6): decrypts `encrypted_venue_payload` and populates `revealed_pass`.
   - Includes `server_time` (ISO UTC) so client countdown timers can correct local clock skew.

---

## 8. Step 5: Dashboard Lobby Wiring (`dashboard/`)

1. **`dashboard/lib/apiClient.ts`:**
   - Add `triggerYieldMatch(roomCode: string): Promise<SquadStateOut>` -> `POST /api/squads/${roomCode}/match`.
   - Add `fetchSquadState(roomCode: string): Promise<SquadStateOut>` -> `GET /api/squads/${roomCode}`.
2. **`dashboard/hooks/useSquadRealtime.ts`:**
   - Listen for `MATCH_READY` broadcast (and `squad_rooms` `UPDATE` where `status` becomes `YIELD_MATCHED`) -> automatically fetch `fetchSquadState(roomCode)` so every friend's screen receives the mystery clues and blurred map summary immediately.
3. **`dashboard/components/lobby/SquadLobby.tsx`:**
   - Wire `"Find Mystery Table (Live Swiggy MCP)"` button (`data-testid="find-mystery-table-btn"`) to `triggerYieldMatch`.
   - Show animated MCP matching stepper while in-flight (*"Scanning nearby Dineout cafes -> Checking afternoon slots -> Crafting all-inclusive combo -> Sealing Mystery Token"*).
   - When `status === "YIELD_MATCHED"`, render the **Mystery Clue Preview Card** (`data-testid="mystery-clues-card"`) showing:
     - `All-Inclusive ₹199 / ₹299 / ₹399` badge + estimated retail value comparison (e.g., `"₹430 value for ₹199"`)
     - 3 Clue pills (`"3.1 km from campus • 4.4★ • Chill Aesthetic Cafe"`)
     - Placeholder CTA for Phase 5 Checkout (`"Lock My Share (₹199)"`).

---

## 9. Step 6: Unit Tests & Phase 3–4 Playwright E2E (`e2e/tests/phase3_4_mcp_match.spec.ts`)

### 9.1 Backend Unit Tests (`backend/tests/test_clue_masker.py`)
1. `test_aes_gcm_roundtrip`: encrypts venue JSON and decrypts identically; rejects tampered ciphertext.
2. `test_jitter_coordinates_bounds`: runs 1,000 iterations and asserts true `(lat, lng)` is always `< 950m` from `(anchor_lat, anchor_lng)` and `>= 350m` away from circle center.
3. `test_clue_sanitizer_strips_venue_name`: feeds synthetic clues containing `"Third Wave"` and `"80 Feet Road"` -> asserts zero occurrences remain after `sanitize_clues()`.

### 9.2 Playwright E2E Test (`e2e/tests/phase3_4_mcp_match.spec.ts`)
1. **Setup Two Connected Browsers:** Student A creates a 2+ person squad room (`₹199`, `4:00 PM`), Student B joins in Context B.
2. **Host Triggers Yield Match:**
   - Intercept network responses (`pageA.waitForResponse` & `pageB.waitForResponse`) for `POST /api/squads/.../match` and `GET /api/squads/...`.
   - Click `[data-testid="find-mystery-table-btn"]` on `pageA`.
3. **Zero-Spoiler Network & UI Assertions:**
   - Assert `POST /match` returns `200 OK` and response JSON contains `mystery_token`, `clues`, and `blurred_zone`, with `revealed_pass === null`.
   - Assert response JSON string does **not** contain the matched restaurant's name or exact coordinates (verified against `GET /api/mcp-trace` or known snapshot venue names).
   - Assert `[data-testid="mystery-clues-card"]` appears on **both** `pageA` and `pageB` in real time.
4. **Non-Host Permission Guard:**
   - Assert Student B cannot trigger `POST /match` directly (API returns `403`).

---

## 10. Phase 4 Verification Checklist & Exit Gate

### 10.1 Verification Commands
1. Run backend unit tests (`pytest`):
   ```bash
   cd backend
   source .venv/bin/activate
   pytest tests/test_mcp_connectors.py tests/test_clue_masker.py -v
   ```
2. Typecheck dashboard:
   ```bash
   cd dashboard && npx tsc --noEmit
   ```
3. Run Playwright E2E regression (`phases 0–4`):
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts tests/phase1_auth_gate.spec.ts tests/phase2_realtime_lobby.spec.ts tests/phase3_4_mcp_match.spec.ts
   ```

### 10.2 Phase 4 Exit Criteria (Must Pass Before Phase 5)
- [ ] Host can trigger live yield matching from `SquadLobby`, executing Dineout MCP calls (`search_restaurants_dineout`, `get_available_slots`, `get_restaurant_offers`) and Gemini 2.5 Flash synthesis.
- [ ] `mystery_matches` stores AES-GCM encrypted venue payload, jittered `blurred_zone`, and sanitized `public_clues`.
- [ ] All connected squad members receive masked clues simultaneously via Supabase Realtime without exposing venue identity in browser network payloads.
- [ ] `mcp_trace_logs` records all Phase 4 MCP tool invocations cleanly.
- [ ] `pytest` unit tests and `phase3_4_mcp_match.spec.ts` pass cleanly.
