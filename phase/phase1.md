# Phase 1: Student Authentication, Campus Gate & Route Protection

**Project:** Swiggy MysteryTable (Swiggy Food for Thought 2.0 Hackathon)  
**Phase Scope:** College email / OTP verification, Supabase Auth callback & session persistence, Next.js middleware route protection (`/lobby`, `/squad/*`), FastAPI JWT verification dependency (`core/security.py`), and Phase 1 Playwright E2E suite (`phase1_auth_gate.spec.ts`)  
**Prerequisites:** Phase 0 completed (`supabase/schema.sql` applied, `/health` returning `200 OK`, `phase0_health.spec.ts` passing)  
**Aligned Structure:** `dashboard/` (`middleware.ts`, `app/login/`, `app/auth/callback/`, `app/layout.tsx`) + `backend/` (`core/security.py`, `models/schemas.py`) + `e2e/tests/phase1_auth_gate.spec.ts`

---

## Table of Contents

1. [Phase 1 Objectives & Business Guardrail](#1-phase-1-objectives--business-guardrail)
2. [Deliverables & Exact File Inventory](#2-deliverables--exact-file-inventory)
3. [End-to-End Auth & Route Guard Flow](#3-end-to-end-auth--route-guard-flow)
4. [Step 1: Supabase Auth & `student_profiles` Sync](#4-step-1-supabase-auth--student_profiles-sync)
5. [Step 2: FastAPI JWT & Verified-Student Dependency (`backend/`)](#5-step-2-fastapi-jwt--verified-student-dependency-backend)
6. [Step 3: Next.js Middleware & Session Callback (`dashboard/`)](#6-step-3-nextjs-middleware--session-callback-dashboard)
7. [Step 4: Login Page, Auth Provider & Token-Aware API Client (`dashboard/`)](#7-step-4-login-page-auth-provider--token-aware-api-client-dashboard)
8. [Step 5: Phase 1 Playwright E2E Suite (`e2e/tests/phase1_auth_gate.spec.ts`)](#8-step-5-phase-1-playwright-e2e-suite-e2etestsphase1_auth_gatespects)
9. [Phase 1 Verification Checklist & Exit Gate](#9-phase-1-verification-checklist--exit-gate)

---

## 1. Phase 1 Objectives & Business Guardrail

A core premise of **Swiggy MysteryTable** is **campus-gated opaque pricing**: restaurants only offer ₹199 / ₹299 / ₹399 afternoon combos because access is restricted to verified college students, preventing full-price evening/weekend customers from exploiting the inventory.

Phase 1 implements that trust boundary across both the Next.js frontend and the FastAPI backend:
1. **Unauthenticated & Unverified Redirects:** Requests to `/lobby` or `/squad/[roomCode]` without an active verified student session are redirected cleanly to `/login` (preserving a `?next=` return URL so invited squad members land straight back in their friend's room after signing in).
2. **College Domain Validation + OTP Verification:** Students authenticate via Supabase Auth using an academic email (`@*.edu`, `@*.ac.in`, or configured campus domain allowlist) with Magic Link / 6-digit Email OTP.
3. **Demo-Ready Judge / Test Accounts:** When `NEXT_PUBLIC_ENABLE_DEMO_CONTROLS=true` (and `ENABLE_DEMO_STUDENT_BYPASS=true` on FastAPI), `/login` provides 1-click sign-in buttons for pre-seeded verified student accounts (`student.a@campus.ac.in`, `student.b@campus.ac.in`) so multi-browser demos and Playwright tests run deterministically without waiting on live email delivery.
4. **Backend Zero-Trust JWT Enforcement:** FastAPI never trusts client-supplied `user_id` parameters; `backend/core/security.py` cryptographically verifies the Supabase JWT and checks `student_profiles.is_verified` before allowing any room, match, or payment operation.

---

## 2. Deliverables & Exact File Inventory

| Path | Action | Purpose |
| :--- | :--- | :--- |
| `supabase/schema.sql` | Update (if needed) | Add `auth.users` -> `student_profiles` auto-provision trigger & `INSERT` RLS policy for own row |
| `backend/core/security.py` | Create | Supabase JWT decoder + `get_current_user` & `require_verified_student` FastAPI dependencies |
| `backend/models/schemas.py` | Create | Pydantic v2 models starting with `StudentProfileOut`, `CampusVerifyRequest`, and base error schema |
| `backend/main.py` | Update | Expose `GET /auth/me` (or `/api/me`) protected by `require_verified_student` for session/auth verification |
| `dashboard/middleware.ts` | Create | Edge-compatible Supabase SSR session refresh + route guard for `/lobby` and `/squad/*` |
| `dashboard/app/auth/callback/route.ts` | Create | Exchanges Supabase PKCE `code` for session cookies, syncs `student_profiles`, redirects to `next` |
| `dashboard/app/login/page.tsx` | Create | College email OTP / Magic Link sign-in UI + Demo Student quick-login switcher |
| `dashboard/app/layout.tsx` | Update | Wrap app with client Auth Context / session listener & sign-out/user state in `Navbar` |
| `dashboard/components/ui/Navbar.tsx` | Update | Show verified student handle, campus pill, monthly Re-Roll badge preview, and Sign Out button |
| `dashboard/lib/apiClient.ts` | Update | Automatically attach `Authorization: Bearer <access_token>` from Supabase session on FastAPI calls |
| `e2e/fixtures/squad_fixtures.ts` | Update | Add test student accounts and campus domain fixtures |
| `e2e/tests/phase1_auth_gate.spec.ts` | Create | Verifies route protection, student login, session persistence across reload, and FastAPI JWT rejection |

---

## 3. End-to-End Auth & Route Guard Flow

```mermaid
sequenceDiagram
    autonumber
    actor Student as College Student
    participant MW as Next.js middleware.ts
    participant Login as /login Page
    participant SupaAuth as Supabase Auth
    participant CB as /auth/callback/route.ts
    participant DB as Supabase PostgreSQL
    participant API as FastAPI (core/security.py)

    Student->>MW: GET /squad/MYST-4821 (Unauthenticated)
    MW-->>Student: 307 Redirect -> /login?next=/squad/MYST-4821

    Student->>Login: Enter college email (aarav@campus.ac.in)
    Login->>Login: Validate allowed academic domain
    Login->>SupaAuth: signInWithOtp(email, emailRedirectTo=/auth/callback?next=...)
    SupaAuth-->>Student: Send Magic Link / 6-digit OTP

    Student->>CB: Click link / verify OTP -> /auth/callback?code=...&next=/squad/MYST-4821
    CB->>SupaAuth: exchangeCodeForSession(code)
    SupaAuth-->>CB: Session Cookies + JWT (sub, email)
    CB->>DB: Upsert student_profiles (is_verified=true, campus_id)
    CB-->>Student: 302 Redirect -> /squad/MYST-4821

    Student->>API: Request with Authorization: Bearer <jwt>
    API->>API: Verify JWT signature & expiry (SUPABASE_JWT_SECRET)
    API->>DB: Fetch student_profiles where id = sub
    alt is_verified == true
        API-->>Student: 200 OK (StudentContext injected)
    else not verified or invalid token
        API-->>Student: 401 / 403 STUDENT_NOT_VERIFIED
    end
```

---

## 4. Step 1: Supabase Auth & `student_profiles` Sync

### 4.1 Campus Domain Allowlist Rules
Define a shared domain policy (mirrored on frontend validation and backend verification):
- Allowed academic patterns: `*.edu`, `*.ac.in`, `*.edu.in`
- Configurable hackathon test/override domains via env (`ALLOWED_CAMPUS_DOMAINS=campus.ac.in,bits-pilani.ac.in,iiitb.ac.in,christuniversity.in`)
- Default campus mapping helper: maps domain or user-selected campus dropdown to `{campus_id, campus_lat, campus_lng}` (e.g., `blr-koramangala` -> `12.9352, 77.6245`).

### 4.2 Database Auto-Provisioning & RLS Update (`supabase/schema.sql`)
Ensure every new `auth.users` signup automatically gets a `student_profiles` row (or can upsert their own row cleanly on first callback):
- Add `INSERT` policy on `student_profiles` for `auth.uid() = id` (if not handled exclusively via DB trigger), while keeping `is_verified` and `dinecash_balance_inr` protected from arbitrary client tampering in production (or managed via trigger + FastAPI service role).
- Recommended clean approach: a PostgreSQL `AFTER INSERT ON auth.users` trigger `public.handle_new_auth_user()` (`security definer`) that:
  1. Extracts `email` and domain suffix.
  2. Sets `college_domain`, `display_name` (from `raw_user_meta_data` or email prefix), `campus_id`, `reroll_month_key` (`to_char(now(), 'YYYY-MM')`), and `monthly_rerolls_remaining = 1`.
  3. Sets `is_verified = true` when email ends with an academic domain (`.edu`, `.ac.in`, `.edu.in`).

### 4.3 Pre-Seeded Test Students (For Playwright & Demo Mode)
Create two verified student accounts in Supabase Auth (via Supabase Dashboard or a one-off seed script using `supabase_admin`):
- `student.a@campus.ac.in` (Host account — `is_verified = true`, `monthly_rerolls_remaining = 1`)
- `student.b@campus.ac.in` (Squad Friend account — `is_verified = true`, `monthly_rerolls_remaining = 1`)

---

## 5. Step 2: FastAPI JWT & Verified-Student Dependency (`backend/`)

### 5.1 `backend/models/schemas.py`
Start `schemas.py` with the Phase 1 authentication and student profile contracts (later phases append squad, match, reveal, and trace schemas to this file):

```python
from pydantic import BaseModel, Field


class StudentProfileOut(BaseModel):
    id: str
    email: str
    display_name: str
    college_domain: str
    campus_id: str
    is_verified: bool
    monthly_rerolls_remaining: int = Field(ge=0)
    dinecash_balance_inr: int = Field(ge=0)


class ErrorDetail(BaseModel):
    code: str
    message: str
    request_id: str | None = None


class ErrorResponse(BaseModel):
    error: ErrorDetail
```

### 5.2 `backend/core/security.py`
Implement reusable FastAPI dependencies using `HTTPBearer` and `python-jose`:

1. **`extract_bearer_token`**:
   - Reads `Authorization: Bearer <token>` header; raises `401 UNAUTHENTICATED` if missing or malformed.
2. **`verify_supabase_jwt(token: str) -> dict`**:
   - Decodes JWT using `settings.SUPABASE_JWT_SECRET` (`HS256`, `audience="authenticated"`).
   - Validates `exp` and presence of `sub` (UUID string) and `email`.
   - Raises `401 INVALID_OR_EXPIRED_TOKEN` on `JWTError` or expired signature.
   - Note: If Supabase project uses asymmetric `ES256`/`RS256` keys instead of HS256 secret, fetch/cache JWKS from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` as fallback.
3. **`get_current_student(claims = Depends(verify_supabase_jwt)) -> StudentProfileOut`**:
   - Queries `student_profiles` via `supabase_admin` where `id = claims["sub"]`.
   - If no row exists yet (edge case on fresh OAuth/OTP), auto-provisions the `student_profiles` row using `claims["email"]` and academic domain check so auth never deadlocks.
4. **`require_verified_student(student = Depends(get_current_student)) -> StudentProfileOut`**:
   - Checks `student.is_verified is True`.
   - If false, raises HTTP `403` with `{"error": {"code": "STUDENT_NOT_VERIFIED", "message": "Verified college email required to access MysteryTable."}}`.

### 5.3 Protected Session Check Endpoint
Expose `GET /auth/me` (mounted in `backend/main.py`) using `Depends(require_verified_student)`:
- Returns `StudentProfileOut` (`200 OK`) for verified students.
- Returns `401` for missing/invalid tokens and `403` for unverified accounts.
- Gives `dashboard` and `phase1_auth_gate.spec.ts` an authoritative round-trip check proving Next.js JWT -> FastAPI verification works before Phase 2 starts.

---

## 6. Step 3: Next.js Middleware & Session Callback (`dashboard/`)

### 6.1 `dashboard/middleware.ts`
Using `@supabase/ssr` (`createServerClient`):
1. Refresh the Supabase auth session on matching routes (`config.matcher` excluding `_next/static`, `_next/image`, `favicon.ico`, and static assets).
2. Call `await supabase.auth.getUser()` (always use `getUser()`, never trust unverified `getSession()` on server/middleware).
3. Define route protection rules:
   - **Protected prefixes:** `/lobby`, `/squad` (`/squad/*`).
   - **If `!user` on a protected route:** Redirect `307` to `/login?next=${encodeURIComponent(pathname + search)}`.
   - **If `user` exists on `/lobby` or `/squad/*`:** Verify `student_profiles.is_verified` (or user metadata verification claim); if unverified, redirect to `/login?error=unverified_campus_email`.
   - **If `user` is verified and visits `/login`:** Redirect cleanly to `searchParams.get("next") || "/lobby"`.

### 6.2 `dashboard/app/auth/callback/route.ts`
Handles both Magic Link PKCE (`?code=...`) and OTP verification redirects:
1. Read `code` and `next` from `request.nextUrl.searchParams` (sanitize `next` so it starts with `/` and cannot open-redirect to external origins).
2. Create server Supabase client (`lib/supabaseServer.ts`) and call `await supabase.auth.exchangeCodeForSession(code)`.
3. On success:
   - Fetch authenticated user via `supabase.auth.getUser()`.
   - Trigger profile check/sync (or call FastAPI `/auth/me` / ensure `student_profiles` exists with academic domain verification).
   - Redirect to `next` (default `/lobby`).
4. On failure: redirect to `/login?error=auth_callback_failed`.

---

## 7. Step 4: Login Page, Auth Provider & Token-Aware API Client (`dashboard/`)

### 7.1 `dashboard/app/login/page.tsx`
Build a clean, mobile-first Campus Gate interface (`max-w-md` centered):
- **College Email Verification Form:**
  - Email input (`placeholder="you@college.ac.in"`) with instant client-side academic domain hint (`.edu`, `.ac.in`, `.edu.in`).
  - **Send OTP / Magic Link** button -> calls `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + '/auth/callback?next=' + encodeURIComponent(nextPath) } })`.
  - **6-Digit OTP Code Entry Step:** Once email is sent, toggles inline to accept the 6-digit token via `supabase.auth.verifyOtp({ email, token, type: "email" })` so students don't even have to switch tabs on mobile.
  - On OTP verification success, calls `router.push(nextPath)` + `router.refresh()`.
- **Campus Selector:** Allows selecting target campus cluster (`Koramangala / Indiranagar`, `HSR / Bellandur`, `North Campus`, etc.) stored in user profile/state.
- **Hackathon Demo Quick-Login Panel (Gated by `NEXT_PUBLIC_ENABLE_DEMO_CONTROLS === "true"`):**
  - Clearly labeled `"Hackathon Demo Accounts"` card with two buttons:
    - `Sign in as Student A (Host)` (`student.a@campus.ac.in`)
    - `Sign in as Student B (Squad Mate)` (`student.b@campus.ac.in`)
  - Uses `supabase.auth.signInWithPassword(...)` with the seeded test credentials so live judges and Playwright tests can test two separate browser sessions in seconds.
- **Inline Error Banner:** Displays friendly messages for `?error=unverified_campus_email`, `?error=auth_callback_failed`, or invalid OTP attempts.

### 7.2 Auth Context & `Navbar.tsx` Updates (`dashboard/app/layout.tsx`)
- Create an `AuthProvider` client wrapper (or `useAuth` hook) mounted in `layout.tsx` that:
  - Subscribes to `supabase.auth.onAuthStateChange`.
  - Fetches `GET /auth/me` from FastAPI when a session is present to hydrate `studentProfile` (`display_name`, `campus_id`, `monthly_rerolls_remaining`, `is_verified`).
- Update `Navbar.tsx`:
  - When signed out: shows `Campus Login` link.
  - When signed in: shows verified student badge (`data-testid="verified-student-pill"`), display name, campus label, and `Sign Out` button (`supabase.auth.signOut()` + redirect to `/`).

### 7.3 Token-Aware `dashboard/lib/apiClient.ts`
Upgrade `apiClient.ts` from Phase 0 so every request automatically attaches the Supabase session access token:
- Retrieve session via `const { data: { session } } = await supabase.auth.getSession()`.
- Inject `Authorization: Bearer ${session.access_token}` when present.
- Add `fetchCurrentStudent(): Promise<StudentProfileOut>` calling `GET /auth/me`.
- Handle `401` / `403` cleanly by throwing typed `ApiError` (`code`, `message`, `status`) so UI redirects to `/login` if a session expires mid-flow.

### 7.4 Placeholder Protected Pages (Ready for Phase 2)
Even though full multiplayer room features are built in Phase 2, create minimal authenticated stub pages for `/lobby` (`dashboard/app/lobby/page.tsx`) and `/squad/[roomCode]` (`dashboard/app/squad/[roomCode]/page.tsx`) at the end of Phase 1 so `middleware.ts` and `phase1_auth_gate.spec.ts` can verify real route protection and `?next=` deep-link redirects immediately.

---

## 8. Step 5: Phase 1 Playwright E2E Suite (`e2e/tests/phase1_auth_gate.spec.ts`)

Write comprehensive Playwright tests covering security boundaries, session persistence, and deep-link redirects:

1. **Test 1 — Protected Route Redirect (`Unauthenticated`):**
   - Clear cookies/storage -> navigate directly to `/lobby` -> assert URL redirects to `/login?next=%2Flobby`.
   - Navigate directly to `/squad/MYST-1234` -> assert URL redirects to `/login?next=%2Fsquad%2FMYST-1234`.
2. **Test 2 — Academic Domain Validation (Client Guard):**
   - On `/login`, enter a non-academic email (`random@gmail.com`) -> submit -> assert inline validation message warns that a verified college email is required (and OTP is not sent).
3. **Test 3 — Student Login & `?next=` Deep-Link Return:**
   - Open `/squad/MYST-9999` while signed out -> redirected to `/login?next=%2Fsquad%2FMYST-9999`.
   - Click `Sign in as Student A (Host)` (or submit seeded demo login) -> assert redirect lands back on `/squad/MYST-9999` and `[data-testid="verified-student-pill"]` is visible in `Navbar`.
4. **Test 4 — Session Persistence Across Hard Reload:**
   - After signing in and reaching `/lobby`, execute `await page.reload()` -> assert user remains on `/lobby` (not bounced back to `/login`) and `GET /auth/me` returns `200 OK`.
5. **Test 5 — FastAPI Zero-Trust Enforcement:**
   - Call `GET ${API_URL}/auth/me` via Playwright `request` without an `Authorization` header -> assert `401`.
   - Call `GET ${API_URL}/auth/me` with `Authorization: Bearer invalid.token.here` -> assert `401`.
6. **Test 6 — Sign Out Clears Access:**
   - Click `Sign Out` in `Navbar` -> navigate to `/lobby` -> assert redirect back to `/login`.

---

## 9. Phase 1 Verification Checklist & Exit Gate

### 9.1 Verification Commands
1. Ensure FastAPI and Next.js are running (`localhost:8000` and `localhost:3000`).
2. Run TypeScript check on `dashboard`:
   ```bash
   cd dashboard && npx tsc --noEmit
   ```
3. Run Phase 0 + Phase 1 E2E tests together (no regressions):
   ```bash
   cd e2e && npx playwright test tests/phase0_health.spec.ts tests/phase1_auth_gate.spec.ts
   ```

### 9.2 Phase 1 Exit Criteria (Must Pass Before Phase 2)
- [ ] Unauthenticated requests to `/lobby` and `/squad/*` redirect to `/login` with preserved `?next=` parameter.
- [ ] College email OTP / Magic Link flow works end-to-end via `/auth/callback/route.ts` and syncs `student_profiles`.
- [ ] Demo student accounts (`Student A` & `Student B`) sign in cleanly for multi-browser testing.
- [ ] Authenticated sessions persist across browser reloads and sign-out clears cookies cleanly.
- [ ] FastAPI `core/security.py` rejects missing/invalid JWTs (`401`) and unverified users (`403`), and returns `StudentProfileOut` on `GET /auth/me` (`200`).
- [ ] Both `phase0_health.spec.ts` and `phase1_auth_gate.spec.ts` pass in Playwright.
