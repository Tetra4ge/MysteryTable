# Phase 2: Squad Lobby, Room Creation & Supabase Realtime Multiplayer Voting

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** Create/Join Squad Room (`/lobby`), live multiplayer room (`/squad/[roomCode]`), Supabase Realtime presence + `postgres_changes` voting (`useSquadRealtime.ts`), dietary split & vibe aggregation, Re-Roll Token status badge, and two-browser Playwright sync verification (`phase2_realtime_lobby.spec.ts`)  
**Prerequisites:** Phase 1 completed (`middleware.ts` guarding `/lobby` & `/squad/*`, `/login` & `/auth/callback` working, `phase1_auth_gate.spec.ts` passing)  
**Aligned Structure:** `supabase/schema.sql` (RLS/RPC helpers) + `dashboard/app/lobby/page.tsx` + `dashboard/app/squad/[roomCode]/page.tsx` + `dashboard/components/lobby/*` + `dashboard/hooks/useSquadRealtime.ts` + `e2e/tests/phase2_realtime_lobby.spec.ts`

---

## Table of Contents

1. [Phase 2 Objectives & Product Rules](#1-phase-2-objectives--product-rules)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Realtime Multiplayer Sync Architecture](#3-realtime-multiplayer-sync-architecture)
4. [Step 1: Supabase Lobby RPCs & RLS Refinements (`supabase/schema.sql`)](#4-step-1-supabase-lobby-rpcs--rls-refinements-supabaseschemasql)
5. [Step 2: Shared Squad Types & Lobby Helpers (`dashboard/`)](#5-step-2-shared-squad-types--lobby-helpers-dashboard)
6. [Step 3: Create / Join Lobby Page (`dashboard/app/lobby/page.tsx`)](#6-step-3-create--join-lobby-page-dashboardapplobbypage-tsx)
7. [Step 4: Supabase Realtime Hook (`dashboard/hooks/useSquadRealtime.ts`)](#7-step-4-supabase-realtime-hook-dashboardhooksusesquadrealtime-ts)
8. [Step 5: Live Squad Room & Voting Components (`dashboard/components/lobby/` & `/squad/[roomCode]`)](#8-step-5-live-squad-room--voting-components-dashboardcomponentslobby--squadroomcode)
9. [Step 6: Phase 2 Two-Browser Playwright Suite (`e2e/tests/phase2_realtime_lobby.spec.ts`)](#9-step-6-phase-2-two-browser-playwright-suite-e2etestsphase2_realtime_lobbyspects)
10. [Phase 2 Verification Checklist & Exit Gate](#10-phase-2-verification-checklist--exit-gate)

---

## 1. Phase 2 Objectives & Product Rules

MysteryTable turns afternoon dining into a **multiplayer social ritual**. Rather than one person guessing everyone's dietary needs and budget over a noisy WhatsApp thread, the squad aligns inside one shared live room:

1. **Squad Creation Constraints:**
   - **Squad Size:** `2` to `8` friends (default `4`).
   - **Afternoon Yield Window:** Slots strictly selectable within **2:30 PM – 6:30 PM** (today or next weekday) to preserve off-peak restaurant yield economics.
   - **All-Inclusive Fixed Tiers:** `₹199` (*Chill Byte*), `₹299` (*Squad Feast*), or `₹399` (*Rooftop Social*).
   - **Vibe Tags:** `Chill Aesthetic Cafe`, `Boardgame & Coffee Spot`, or `Rooftop Hangout`.
2. **Real-Time Dietary & Vibe Alignment:**
   - Every joined friend sets their individual dietary preference (`VEG` or `NON_VEG`) and casts a vibe vote.
   - The room automatically computes the live split (e.g., `2 Veg • 2 Non-Veg`) and winning vibe (with host vote breaking ties) that Phase 4's AI Yield Matcher will send to Swiggy Dineout MCP.
3. **Monthly Re-Roll Token Visibility:**
   - On `/lobby`, students clearly see their remaining monthly Re-Roll Token (`1 Free Re-Roll Left`) and closed-loop DineCash balance before locking a room.
4. **Two-Device Live Sync:**
   - Two friends opening the same `/squad/MYST-XXXX` URL on separate laptops/phones see joins, online presence dots, dietary toggles, and vibe vote shifts instantaneously without page reloads.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `supabase/schema.sql` | Update | Add `create_squad_room` and `join_squad_room` `SECURITY DEFINER` RPCs + `squad_members` self-update RLS policy |
| `dashboard/types/squad.ts` | Update | Finalize `SquadRoom`, `SquadMember`, `LobbySummary`, `PresenceUser`, `DietarySplit`, `VibeTag` types |
| `dashboard/app/lobby/page.tsx` | Replace stub | Create Squad form, Join by `MYST-XXXX` code, user's active rooms, and monthly Re-Roll Token status card |
| `dashboard/hooks/useSquadRealtime.ts` | Create | Supabase Realtime channel (`postgres_changes` + `presence` + `broadcast` reveal listener) |
| `dashboard/components/lobby/SquadLobby.tsx` | Create | Main multiplayer lobby card, invite link/code copy, live Veg/NV tally, and Phase 4 Match CTA slot |
| `dashboard/components/lobby/VoteControls.tsx` | Create | Interactive `VEG` / `NON_VEG` toggle + 3 Vibe Tag vote pills with live tally counts |
| `dashboard/components/lobby/MemberList.tsx` | Create | Live squad roster showing online presence dot, host badge, dietary pill, vote badge, and open seats |
| `dashboard/app/squad/[roomCode]/page.tsx` | Replace stub | Live room page orchestrating hydration, auto-join prompt for invited friends, and `SquadLobby` |
| `e2e/tests/phase2_realtime_lobby.spec.ts` | Create | Multi-context Playwright test verifying two-browser join, voting, dietary sync, and capacity guardrails |

---

## 3. Realtime Multiplayer Sync Architecture

```mermaid
flowchart TB
    subgraph BrowserA["Browser Context A (Student A - Host)"]
        UI_A["/squad/MYST-4821\nSquadLobby + VoteControls + MemberList"]
        Hook_A["useSquadRealtime('MYST-4821')"]
    end

    subgraph BrowserB["Browser Context B (Student B - Friend)"]
        UI_B["/squad/MYST-4821\nSquadLobby + VoteControls + MemberList"]
        Hook_B["useSquadRealtime('MYST-4821')"]
    end

    subgraph Supabase["Supabase Platform"]
        RPC["RPC: create_squad_room / join_squad_room\n+ RLS UPDATE on squad_members"]
        PG[("PostgreSQL\nsquad_rooms & squad_members")]
        RT["Supabase Realtime\nChannel: room:MYST-4821\n(Presence + Postgres Changes)"]
    end

    UI_A -->|"1. Create Room"| RPC
    UI_B -->|"2. Join Room & Vote VEG/Vibe"| RPC
    RPC --> PG
    PG -->|"WAL Replication Event"| RT
    Hook_A <-->|"Presence + Live Events"| RT
    Hook_B <-->|"Presence + Live Events"| RT
    Hook_A -->|"Re-render < 300ms"| UI_A
    Hook_B -->|"Re-render < 300ms"| UI_B
```

---

## 4. Step 1: Supabase Lobby RPCs & RLS Refinements (`supabase/schema.sql`)

### 4.1 Solving the "First-Time Join" RLS Chicken-and-Egg
Because `squad_rooms` `SELECT` RLS restricts reading to existing room members, an invited friend opening `/squad/MYST-4821` for the first time cannot look up `room_id` via plain `SELECT` before joining. Solve this cleanly without opening `squad_rooms` to public scraping by adding two `SECURITY DEFINER` PostgreSQL RPC functions in `supabase/schema.sql`:

1. **`public.create_squad_room(...)`**:
   - Parameters: `p_campus_id text`, `p_campus_lat double precision`, `p_campus_lng double precision`, `p_squad_size int`, `p_budget_tier_inr int`, `p_vibe_tag text`, `p_slot_time timestamptz`, `p_dietary_pref text`.
   - Verifies `auth.uid()` belongs to a verified `student_profiles` row (`is_verified = true`).
   - Generates a unique 8-char room code (`MYST-` + 4 uppercase alphanumeric chars, e.g. `MYST-4K9P`).
   - Inserts into `squad_rooms` (`host_id = auth.uid()`, `status = 'LOBBY_OPEN'`) and immediately inserts the host into `squad_members` (`dietary_pref = p_dietary_pref`, `vibe_vote = p_vibe_tag`).
   - Returns the created `room_code` and `room_id`.

2. **`public.join_squad_room(p_room_code text, p_dietary_pref text default 'VEG')`**:
   - Verifies `auth.uid()` is a verified student.
   - Looks up `squad_rooms` by `upper(trim(p_room_code))` using `FOR UPDATE` row lock.
   - If not found -> raises `ROOM_NOT_FOUND`.
   - If user is already in `squad_members` -> returns room record idempotently.
   - If `status != 'LOBBY_OPEN'` -> raises `ROOM_ALREADY_LOCKED`.
   - Checks current `count(*) from squad_members where room_id = ...`; if `>= squad_size` -> raises `ROOM_FULL`.
   - Inserts `(room_id, auth.uid(), p_dietary_pref)` into `squad_members` and returns the room record.

3. **Member Self-Update RLS Policy on `squad_members`**:
   ```sql
   create policy "members_update_own_votes" on public.squad_members
     for update
     using (auth.uid() = user_id)
     with check (
       auth.uid() = user_id
       and exists (
         select 1 from public.squad_rooms r
         where r.id = squad_members.room_id and r.status = 'LOBBY_OPEN'
       )
     );
   ```
   This guarantees friends can freely toggle `dietary_pref` and `vibe_vote` while `status = 'LOBBY_OPEN'`, and automatically freezes voting once matching/checkout begins!

---

## 5. Step 2: Shared Squad Types & Lobby Helpers (`dashboard/`)

Update `dashboard/types/squad.ts` with strong TypeScript definitions used by all Phase 2+ components:
- `BudgetTierInr = 199 | 299 | 399`
- `VibeTag = "Chill Aesthetic Cafe" | "Boardgame & Coffee Spot" | "Rooftop Hangout"`
- `DietaryPref = "VEG" | "NON_VEG"`
- `RoomStatus = "LOBBY_OPEN" | "YIELD_MATCHED" | "PAYMENT_HOLD" | "MYSTERY_LOCKED" | "UNVEILED_T45" | "CHECKED_IN" | "CANCELLED_DINECASH"`
- `SquadMemberView`: includes `id`, `user_id`, `display_name` (joined from `student_profiles`), `dietary_pref`, `vibe_vote`, `payment_status`, `paid_amount_inr`, `is_online` (derived from Realtime Presence).
- `SquadRoomView`: room metadata + `members: SquadMemberView[]` + derived `veg_count`, `non_veg_count`, and `leading_vibe`.

Also define a `CAMPUS_PRESETS` map in `dashboard/lib/constants.ts` (or inside `types/squad.ts`) containing campus names and coordinates (e.g., Koramangala Campus Hub `12.9352, 77.6245`, HSR Campus Hub `12.9116, 77.6474`, North Campus Hub `28.6880, 77.2111`) plus afternoon slot generators (`14:30`, `15:30`, `16:00`, `16:30`, `17:30`, `18:00`).

---

## 6. Step 3: Create / Join Lobby Page (`dashboard/app/lobby/page.tsx`)

Replace the Phase 1 stub with the full `/lobby` experience:

### 6.1 Top Status Strip (Account & Guardrail Awareness)
- Displays the signed-in student's **Monthly Re-Roll Token Card**:
  - `Re-Roll Tokens: 1 / 1 Free This Month` (`data-testid="reroll-token-badge"`)
  - `Swiggy DineCash Balance: ₹0`
  - Short helper text: *"Passes lock at T-45 mins. Use your free monthly Re-Roll anytime before reveal."*

### 6.2 Two-Panel Action Layout
1. **Create a Squad Room Form (`data-testid="create-squad-form"`):**
   - **Campus Selector:** Pre-selected from student's profile.
   - **Squad Size Selector:** Stepper / pill buttons `2` through `8` (default `4`).
   - **Afternoon Yield Slot:** Dropdown / chips restricted to `2:30 PM – 6:30 PM` weekday windows (default `Today, 4:00 PM` or next valid afternoon slot).
   - **All-Inclusive Per-Head Budget Tier:** 3 visual cards:
     - `₹199` — *Chill Byte* (Snack + Craft Beverage, all-inclusive)
     - `₹299` — *Squad Feast* (Platter + Side + Cold Brew, all-inclusive)
     - `₹399` — *Rooftop Social* (Multi-course tasting + Dessert, all-inclusive)
   - **Initial Vibe Tag & Host Dietary Split (`VEG` / `NON_VEG`)**.
   - Submit calls `supabase.rpc("create_squad_room", ...)` and navigates to `/squad/${room_code}`.

2. **Join by Room Code Card (`data-testid="join-room-form"`):**
   - Input for 8-character code (`MYST-XXXX`, auto-uppercased).
   - Calls `supabase.rpc("join_squad_room", ...)` and navigates to `/squad/${room_code}`.
   - Displays inline error banner if `ROOM_NOT_FOUND`, `ROOM_FULL`, or `ROOM_ALREADY_LOCKED`.

3. **My Active Rooms List:**
   - Queries `squad_rooms` joined with `squad_members` for rooms the student is already in (`status != 'CANCELLED_DINECASH'`), allowing 1-click re-entry if a student closes their tab.

---

## 7. Step 4: Supabase Realtime Hook (`dashboard/hooks/useSquadRealtime.ts`)

Implement `useSquadRealtime(roomCode: string, currentUser: StudentProfileOut | null)`:

### 7.1 Responsibilities
1. **Initial Hydration:**
   - Loads room details, member list (joined with `student_profiles(display_name)`), and calculates `veg_count`, `non_veg_count`, and `leading_vibe`.
   - Handles auto-join prompt state if the current verified student opened `/squad/MYST-XXXX` via a shared link and is not yet in `squad_members`.
2. **Realtime Channel Subscription (`supabase.channel(\`room:\${roomCode}\`)`):**
   - **`postgres_changes` (`squad_members`, `event: '*'`, `filter: room_id=eq.${room.id}`):** Re-hydrates/patches member roster immediately on join, dietary change, vibe vote, or payment status change.
   - **`postgres_changes` (`squad_rooms`, `event: 'UPDATE'`, `filter: id=eq.${room.id}`):** Syncs room `status` transitions (`LOBBY_OPEN` -> `YIELD_MATCHED` -> `PAYMENT_HOLD` -> `MYSTERY_LOCKED` -> `UNVEILED_T45`).
   - **`presence` (`sync`, `join`, `leave`):** Tracks `{ user_id, display_name }` so `MemberList` renders live green online dots for active friends.
   - **`broadcast` (`event: 'PASS_REVEALED'` & `'MATCH_READY'`):** Exposes callback hooks for Phases 4–6 so every connected device reacts within `< 500 ms` when FastAPI broadcasts a match or T-45 reveal.
3. **Clean Teardown:** Calls `supabase.removeChannel(channel)` inside `useEffect` cleanup.
4. **Mutation Helpers Returned by Hook:**
   - `updateDietaryPref(pref: DietaryPref)` -> updates `squad_members` for `(room_id, currentUser.id)`.
   - `updateVibeVote(vibe: VibeTag)` -> updates `squad_members` for `(room_id, currentUser.id)`.
   - `joinCurrentRoom(pref: DietaryPref)` -> calls `supabase.rpc("join_squad_room", ...)`.

---

## 8. Step 5: Live Squad Room & Voting Components (`dashboard/components/lobby/` & `/squad/[roomCode]`)

### 8.1 `dashboard/components/lobby/MemberList.tsx`
- Renders grid/list of current members (`data-testid="squad-member-row"`):
  - Avatar initial + `display_name` + `Host` badge if `user_id === room.host_id`.
  - Live green online indicator dot (`data-testid="online-dot"`) when present in Realtime `presenceState`.
  - Dietary badge (`Veg` in emerald / `Non-Veg` in orange).
  - Current vibe vote chip.
- Renders dashed placeholder cards for remaining open seats (`"Waiting for friend to join..."`) up to `room.squad_size`.

### 8.2 `dashboard/components/lobby/VoteControls.tsx`
- Disabled automatically if `room.status !== "LOBBY_OPEN"`.
- **My Dietary Preference Toggle (`data-testid="dietary-toggle-veg"`, `data-testid="dietary-toggle-nonveg"`):**
  - Instant optimistic UI state + Supabase update.
- **Vibe Tag Voting Buttons (`data-testid="vibe-vote-..."`):**
  - Displays each vibe option alongside live vote count badge (e.g., `Chill Aesthetic Cafe (2)`).
  - Highlights the student's active choice and shows `"Leading Vibe"` indicator on the current winner.

### 8.3 `dashboard/components/lobby/SquadLobby.tsx`
- Composes room header, invite share bar (`Copy Invite Link` + `Copy Code: MYST-XXXX`), live dietary split summary bar (`data-testid="dietary-tally"`: e.g., `2 Veg • 1 Non-Veg • 3/4 Joined`), `MemberList`, and `VoteControls`.
- Includes the primary **Host Action Footer**:
  - Enabled only when `isHost && members.length >= 2 && room.status === "LOBBY_OPEN"`.
  - Shows `"Find Mystery Table (Live Swiggy MCP)"` button (stubbed in Phase 2 with `"Ready for Phase 4 Yield Match"` or disabled preview state until Phase 4 wires `POST /api/squads/{roomCode}/match`).
  - Non-host friends see `"Waiting for host to trigger Swiggy AI Yield Match..."`.

### 8.4 `dashboard/app/squad/[roomCode]/page.tsx`
- Reads `roomCode` from route params, fetches current verified student via `AuthProvider`.
- Connects `useSquadRealtime(roomCode, student)`.
- If the student opened a friend's invite link and is not yet a member: shows a crisp 1-tap **"Join Squad Room `MYST-XXXX`"** card asking them to pick `Veg` or `Non-Veg` and click Join.
- Once joined, renders `<SquadLobby />` (and in Phases 4–8 will conditionally transition or layer checkout modal, countdown/map reveal card, and MCP Trace Drawer based on `room.status`).

---

## 9. Step 6: Phase 2 Two-Browser Playwright Suite (`e2e/tests/phase2_realtime_lobby.spec.ts`)

Write multi-context Playwright tests validating genuine two-device realtime behavior:

1. **Test 1 — Host Creates Squad Room on `/lobby`:**
   - Sign in as `Student A` (`student.a@campus.ac.in`).
   - Verify Monthly Re-Roll Token badge (`1 / 1 Free`) renders on `/lobby`.
   - Select `Squad Size: 4`, `Budget: ₹199`, `Slot: 4:00 PM`, `Vibe: Chill Aesthetic Cafe`, `Dietary: VEG`, and submit.
   - Assert redirect to `/squad/MYST-...`, status `LOBBY_OPEN`, and `[data-testid="dietary-tally"]` shows `1 Veg • 0 Non-Veg` (`1 / 4 Joined`).

2. **Test 2 — Second Student Joins via Invite Link & Syncs Live:**
   - Launch a **second isolated browser context (`contextB`)**.
   - Open `/squad/MYST-...` directly while unauthenticated -> assert redirect to `/login?next=...` -> sign in as `Student B` -> return to `/squad/MYST-...`.
   - Select `NON_VEG` and click `Join Squad Room`.
   - Assert **both** `pageA` and `pageB` reflect `2 / 4 Joined`, `Student B` appears in `pageA`'s `MemberList` with an online presence dot, and `[data-testid="dietary-tally"]` updates to `1 Veg • 1 Non-Veg` without reloading `pageA`!

3. **Test 3 — Live Vote & Dietary Toggle Sync Across Browsers:**
   - On `pageB`, click `Boardgame & Coffee Spot` vibe vote and toggle dietary to `VEG`.
   - Assert `pageA` updates within 2 seconds to show `2 Veg • 0 Non-Veg` and `Boardgame & Coffee Spot (1)`.

4. **Test 4 — Room Capacity & Invalid Code Guardrails:**
   - On `/lobby`, submitting a non-existent code `MYST-0000` displays a clean `Room not found` error without crashing.

---

## 10. Phase 2 Verification Checklist & Exit Gate

### 10.1 Verification Commands
1. Apply updated `supabase/schema.sql` (new RPC functions & `squad_members` update policy) in Supabase SQL Editor.
2. Run Next.js typecheck:
   ```bash
   cd dashboard && npx tsc --noEmit
   ```
3. Run Playwright regression across Phases 0, 1, and 2:
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts tests/phase1_auth_gate.spec.ts tests/phase2_realtime_lobby.spec.ts
   ```

### 10.2 Phase 2 Exit Criteria (Must Pass Before Phase 3)
- [ ] Verified students can create a `2–8` person room with `₹199 / ₹299 / ₹399` tiers and `2:30 PM – 6:30 PM` slots on `/lobby`.
- [ ] Monthly Re-Roll Token status (`1 / 1`) displays accurately on `/lobby`.
- [ ] Invited friends opening `/squad/MYST-XXXX` authenticate via `?next=` and join via `join_squad_room` RPC.
- [ ] Two concurrent browser sessions sync member joins, online presence dots, `VEG`/`NON_VEG` toggles, and vibe votes in real time (`< 500ms`) with zero manual refreshes.
- [ ] `phase0_health.spec.ts`, `phase1_auth_gate.spec.ts`, and `phase2_realtime_lobby.spec.ts` all pass cleanly.
