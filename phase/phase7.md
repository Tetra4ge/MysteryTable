# Phase 7: Blurred-to-Pin Map, QR Redemption Pass, Scenes Card & Reveal E2E

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** SSR-safe Leaflet `BlurredRadiusMap.tsx` (jittered zone -> exact pin fly-to), `QrRedemptionPass.tsx` (`qrcode.react`), `ScenesCrossSellCard.tsx` (Swiggy Scenes evening pairing), integration into `MysteryCountdown.tsx` & `RevealCardFlip.tsx`, and combined Phases 6–7 Playwright E2E suite (`phase6_7_reveal_flow.spec.ts`)  
**Prerequisites:** Phase 6 completed (`reveal_guard.py`, `routers/reveals.py`, `useCountdown.ts`, `DemoTimeWarpBar.tsx`, `RevealCardFlip.tsx` working)  
**Aligned Structure:** `dashboard/components/reveal/` (`BlurredRadiusMap.tsx`, `QrRedemptionPass.tsx`, `ScenesCrossSellCard.tsx`) + `e2e/tests/phase6_7_reveal_flow.spec.ts`

---

## Table of Contents

1. [Phase 7 Objectives & Experience Design](#1-phase-7-objectives--experience-design)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [Visual State Progression (Pre-T-45 vs. Post-T-45)](#3-visual-state-progression-pre-t-45-vs-post-t-45)
4. [Step 1: SSR-Safe Leaflet Map (`BlurredRadiusMap.tsx`)](#4-step-1-ssr-safe-leaflet-map-blurredradiusmaptsx)
5. [Step 2: Scannable QR Table Pass (`QrRedemptionPass.tsx`)](#5-step-2-scannable-qr-table-pass-qrredemptionpasstsx)
6. [Step 3: Swiggy Scenes Cross-Sell Card (`ScenesCrossSellCard.tsx`)](#6-step-3-swiggy-scenes-cross-sell-card-scenesscrosssellcardtsx)
7. [Step 4: Wire Components into `MysteryCountdown`, `RevealCardFlip` & `/squad/[roomCode]`](#7-step-4-wire-components-into-mysterycountdown-revealcardflip--squadroomcode)
8. [Step 5: Phases 6–7 Synchronized E2E Suite (`e2e/tests/phase6_7_reveal_flow.spec.ts`)](#8-step-5-phases-67-synchronized-e2e-suite-e2etestsphase6_7_reveal_flowspects)
9. [Phase 7 Verification Checklist & Exit Gate](#9-phase-7-verification-checklist--exit-gate)

---

## 1. Phase 7 Objectives & Experience Design

Phase 7 completes the student-facing mystery experience so the **2-minute hackathon demo video** looks polished, tactile, and unmistakably Swiggy-native:

1. **Spatial Mystery -> Exact Drop (`BlurredRadiusMap.tsx`):** Before T-45, students see only a jittered Swiggy-orange zone circle on Leaflet. At T-45, the map smoothly flies to the exact venue pin with Google Maps directions.
2. **Zero-Friction Restaurant Check-In (`QrRedemptionPass.tsx`):** Generates a high-contrast, scannable QR voucher (`qrcode.react`) encoding the HMAC-signed room code, headcount, Veg/Non-Veg split, and `"All-Inclusive • Paid in Full"` confirmation so partner staff can seat and serve the squad in seconds.
3. **Dineout -> Scenes Cross-Sell Loop (`ScenesCrossSellCard.tsx`):** Displays the contextual nearby evening event returned by Swiggy Scenes MCP (`discover_events`), proving Swiggy's multi-product funnel conversion right on the reveal screen.
4. **Full Multi-Browser Reveal E2E (`phase6_7_reveal_flow.spec.ts`):** Verifies the entire journey from `MYSTERY_LOCKED` countdown -> `Time-Warp` trigger -> synchronized card flip, pin drop, QR rendering, and Scenes pairing across two isolated browser sessions.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `dashboard/components/reveal/BlurredRadiusMap.tsx` | Create | SSR-safe Leaflet component (`dynamic` `ssr: false`) switching from jittered 950m circle to exact venue pin + Directions link |
| `dashboard/components/reveal/QrRedemptionPass.tsx` | Create | High-contrast white QR voucher card (`QRCodeSVG`) encoding `qr_payload`, dietary split, and HMAC badge |
| `dashboard/components/reveal/ScenesCrossSellCard.tsx` | Create | Swiggy Scenes evening event pairing card with distance from cafe, timing, price, and graceful fallback |
| `dashboard/components/reveal/MysteryCountdown.tsx` | Update | Embed `BlurredRadiusMap` in blurred zone mode beneath clue chips |
| `dashboard/components/reveal/RevealCardFlip.tsx` | Update | Embed `BlurredRadiusMap` (exact pin mode), `QrRedemptionPass`, and `ScenesCrossSellCard` inside unveiled back face |
| `dashboard/app/layout.tsx` | Update | Import `leaflet/dist/leaflet.css` cleanly (or inside `BlurredRadiusMap` client wrapper) |
| `e2e/tests/phase6_7_reveal_flow.spec.ts` | Create | Two-browser E2E suite verifying pre-T-45 blurred map, Time-Warp reveal, card flip, exact pin, QR SVG, Scenes card, and reload persistence |

---

## 3. Visual State Progression (Pre-T-45 vs. Post-T-45)

```mermaid
flowchart LR
    subgraph PreT45["Before T-45:00 (MYSTERY_LOCKED)"]
        P1["MysteryCountdown\n(Server-Synced Timer)"]
        P2["BlurredRadiusMap\n(950m Jittered Orange Circle\nNo Pin, No Venue Name)"]
        P3["ReRollButton\n(1 Free Monthly Swap Allowed)"]
    end

    subgraph Trigger["At T-45:00 (or Time-Warp)"]
        T1["RevealCardFlip\n(Framer Motion 3D Flip)"]
    end

    subgraph PostT45["After T-45:00 (UNVEILED_T45)"]
        R1["Venue Header + Fixed Veg/NV Combos\n(Paid in Full • ₹0 Due)"]
        R2["BlurredRadiusMap\n(Fly-To Exact Pin + Directions)"]
        R3["QrRedemptionPass\n(Scannable HMAC QR SVG)"]
        R4["ScenesCrossSellCard\n(Nearby Evening Gig / Open-Mic)"]
    end

    PreT45 --> Trigger --> PostT45
```

---

## 4. Step 1: SSR-Safe Leaflet Map (`BlurredRadiusMap.tsx`)

### 4.1 Avoiding Next.js SSR Crashes
Leaflet touches `window` and `document` on module evaluation. Structure `BlurredRadiusMap.tsx` safely:
- Export a wrapper component from `BlurredRadiusMap.tsx` that loads an inner map canvas (e.g., `LeafletMapInner` in a separate file or `next/dynamic(() => import("./BlurredRadiusMapInner"), { ssr: false })`, or `BlurredRadiusMap` itself imported via `dynamic(..., { ssr: false })` by `MysteryCountdown` and `RevealCardFlip`).
- Use **CartoDB Dark Matter** (`https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`) or clean OSM tiles so the map blends seamlessly with the dark Swiggy MysteryTable UI.
- Replace Leaflet's default broken PNG marker icon paths in Next.js by using a crisp custom `L.divIcon` (pulsing Swiggy-orange `#FC8019` pin) — zero missing asset 404s!

### 4.2 Dual Rendering Modes
Props:
- `isRevealed: boolean`
- `campusCoords: { lat: number; lng: number }`
- `blurredZone: { anchor_lat: number; anchor_lng: number; radius_meters: number }`
- `revealedVenue?: { name: string; address: string; lat: number; lng: number; distance_km: number }`

Behavior:
1. **When `!isRevealed` (`data-testid="blurred-radius-map"`):**
   - Center map on `[blurredZone.anchor_lat, blurredZone.anchor_lng]` at zoom `14`.
   - Render `<Circle center={[blurredZone.anchor_lat, blurredZone.anchor_lng]} radius={blurredZone.radius_meters} pathOptions={{ color: "#FC8019", fillColor: "#FC8019", fillOpacity: 0.16, dashArray: "6 6" }} />`.
   - Render a subtle campus reference marker (`"Campus Hub"`).
   - Overlay top-left pill: `"Mystery Zone • Exact venue drops at T-45"`.
2. **When `isRevealed && revealedVenue` (`data-testid="revealed-pin-map"`):**
   - Use a small `MapFlyToController` child component (`useMap()`) calling `map.flyTo([revealedVenue.lat, revealedVenue.lng], 15, { duration: 1.1 })`.
   - Render custom pulsing `divIcon` `<Marker position={[revealedVenue.lat, revealedVenue.lng]}>` with `<Popup>` showing `revealedVenue.name` and `revealedVenue.address`.
   - Render external button below map: `"Directions in Google Maps"` (`target="_blank"`, `rel="noopener noreferrer"`).

---

## 5. Step 2: Scannable QR Table Pass (`QrRedemptionPass.tsx`)

Implement `QrRedemptionPass.tsx` using `QRCodeSVG` from `qrcode.react`:

1. **High-Contrast Ticket Layout (`data-testid="qr-redemption-pass"`):**
   - Dark outer ticket frame with perforated/notched receipt border aesthetic, and a **pure white inner QR box** (`bg-white p-4 rounded-xl`) so smartphone camera scanners at cafe counters read the QR code reliably.
   - `<QRCodeSVG value={revealedPass.qr_payload} size={168} level="M" includeMargin={false} />`.
2. **Counter Verification Metadata:**
   - **Pass Status Stamp:** `"PAID IN FULL • ₹0 DUE AT TABLE"` (emerald badge).
   - **Room & Headcount:** `{roomCode} • {paxCount} Friends`.
   - **Kitchen Prep Summary:** `{vegCount} Veg • {nonVegCount} Non-Veg • ₹{paidPerHeadInr}/head Tier`.
   - **HMAC Authenticity Footer:** Displays truncated signature (`sig_...`) + `"Copy Check-In Code"` button.

---

## 6. Step 3: Swiggy Scenes Cross-Sell Card (`ScenesCrossSellCard.tsx`)

Implement `ScenesCrossSellCard.tsx` (`data-testid="scenes-cross-sell-card"`):

1. **Header Accent:** Swiggy Scenes gradient pill (`#7C3AED` violet) reading `"Swiggy Scenes Pairing • Continue the Evening"`.
2. **When `pairedScenesEvent` is Present:**
   - **Event Title:** e.g., `"Indie Acoustic Sunset Open-Mic"`.
   - **Category Badge:** e.g., `Open Mic`, `Live Gig`, `Screening`.
   - **Proximity & Timing:** `"{distance_from_cafe_km} km from your cafe • Starts {start_time_display}"`.
   - **Venue & Price:** `"{venue_name} • ₹{price_inr} onwards"`.
   - **CTA Button:** `"Reserve Squad Spots on Scenes"` (opens `booking_url` or displays inline `"Added to Squad Evening Plan"` confirmation toast for demo flow).
3. **Graceful Fallback (`pairedScenesEvent === null`):**
   - Displays `"Explore Evening Gigs & Screenings Near {venue.locality}"` card so no empty space appears if a test campus has zero events in that evening slot.

---

## 7. Step 4: Wire Components into `MysteryCountdown`, `RevealCardFlip` & `/squad/[roomCode]`

1. **`MysteryCountdown.tsx`:**
   - Render dynamically imported `<BlurredRadiusMap isRevealed={false} ... />` directly below the clue pills.
2. **`RevealCardFlip.tsx`:**
   - Back face layout order (mobile-first scrollable ticket):
     1. Revealed Venue Header (`name`, `rating`, `address`, `distance_km`)
     2. Fixed All-Inclusive Combo Checklist (`veg_combo_items` + `non_veg_combo_items`)
     3. `<QrRedemptionPass />`
     4. `<BlurredRadiusMap isRevealed={true} ... />`
     5. `<ScenesCrossSellCard />`
3. **`dashboard/app/squad/[roomCode]/page.tsx`:**
   - Ensure `ReRollButton` cleanly disables (`disabled` + `"Locked at T-45"`) as soon as `status === "UNVEILED_T45"` or `is_revealed === true`.

---

## 8. Step 5: Phases 6–7 Synchronized E2E Suite (`e2e/tests/phase6_7_reveal_flow.spec.ts`)

Write an end-to-end two-browser Playwright test covering the complete lock-to-reveal experience:

1. **Setup:** Create & lock a 2-person `₹199` room with Student A (`pageA`) and Student B (`pageB`) -> both reach `MYSTERY_LOCKED`.
2. **Pre-T-45 Assertions (Both Tabs):**
   - `[data-testid="countdown-timer"]` is visible and ticking down.
   - `[data-testid="blurred-radius-map"] .leaflet-container` is rendered with an SVG `<path>` (circle) and **zero** `[data-testid="revealed-pin-map"]` or `[data-testid="qr-redemption-pass"]`.
3. **Trigger Time-Warp on `pageA`:**
   - Click `[data-testid="time-warp-btn"]` (`"Fast-Forward Clock to T-45:00"`).
4. **Synchronized Post-T-45 Assertions (Both `pageA` and `pageB`):**
   - Without reloading `pageB`, assert `[data-testid="revealed-venue-card"]` becomes visible on **both** `pageA` and `pageB`.
   - Assert `[data-testid="qr-redemption-pass"] svg` renders inside the white QR container with `"PAID IN FULL"` text.
   - Assert `[data-testid="revealed-pin-map"]` renders with Google Maps directions link.
   - Assert `[data-testid="scenes-cross-sell-card"]` renders the paired Swiggy Scenes event.
5. **Post-Reveal Persistence & Guardrail Check:**
   - Reload `pageA` -> assert `RevealCardFlip` remains in unveiled state (`is_revealed === true`).
   - Verify `[data-testid="reroll-btn"]` is either hidden or disabled (and direct `POST /api/squads/{roomCode}/reroll` returns `409 POST_REVEAL_LOCKED`).

---

## 9. Phase 7 Verification Checklist & Exit Gate

### 9.1 Verification Commands
1. Run Next.js production build check (verifies SSR safety for Leaflet + `qrcode.react` + Framer Motion!):
   ```bash
   cd dashboard && npx tsc --noEmit && npm run build
   ```
2. Run Playwright E2E suite (`phases 0–7`):
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts tests/phase1_auth_gate.spec.ts tests/phase2_realtime_lobby.spec.ts tests/phase3_4_mcp_match.spec.ts tests/phase5_pass_reroll.spec.ts tests/phase6_7_reveal_flow.spec.ts
   ```

### 9.2 Phase 7 Exit Criteria (Must Pass Before Phase 8)
- [ ] `npm run build` succeeds with zero SSR `window is not defined` errors from Leaflet.
- [ ] Pre-T-45 map displays only the jittered 950m circle; post-T-45 map flies to the exact venue pin with directions.
- [ ] `QrRedemptionPass` renders a clean scannable SVG QR code with dietary split and `"PAID IN FULL"` status.
- [ ] `ScenesCrossSellCard` displays the live `discover_events` Swiggy Scenes evening pairing.
- [ ] `phase6_7_reveal_flow.spec.ts` passes across two synchronized browser contexts.
