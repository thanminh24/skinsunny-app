# Project Changelog

## 2027-01-01 - Clean-up before publishing

### Fixed
- Deleting photos or an account now removes the rows and the files.
- Validation errors are shown as text; before, they blanked the page.
- Routine ticks stay after a second scan, for every step that is still in the new routine, and streaks count past two days.
- Ingredient conflicts come from the knowledge base; the table behind them was empty. Ingredients without data are no longer shown as safe.
- E-mail and notification settings, and the two weekly surveys, no longer overwrite each other.
- Security headers reach every page.

### Added
- Feedback messages are stored (`POST /feedback`, migration `0011`).
- Tests for payments, model calls and the routine table loader.

### Changed
- The ten longest server functions are split into small ones.

## 2026-06-28 - Temporary Registration OTP Bypass

### Added
- `REQUIRE_EMAIL_VERIFICATION` backend flag (default `true`). When `false`, registration auto-verifies the user and returns `access_token` + `user` without creating an OTP row or calling SMTP — narrower than dev-only `EXPOSE_OTP_PREVIEW`.
- Startup warning when email verification is disabled.
- Unit tests for bypass mode, default OTP mode, and production config guards.

### Changed
- Production deploy sets `REQUIRE_EMAIL_VERIFICATION=false` in `backend/.env.production` until Gmail SMTP `535 BadCredentials` is fixed.

### Rollback (after SMTP fixed)
1. Set `REQUIRE_EMAIL_VERIFICATION=true` in `backend/.env.production`.
2. Redeploy / restart backend.
3. Smoke-test registration with OTP email delivery.

### Known Issues
- Password reset still requires working SMTP; only registration is bypassed.
- Re-enable `REQUIRE_EMAIL_VERIFICATION=true` after SMTP is repaired and smoke-tested.

## 2026-06-28 - Per-User Products, Conflict Products, Product Delete

### Added
- Products are now private per user (`products.owner_user_id`, migration `0010`). Listing, detail, favorites, and conflicts are owner-scoped; non-owned product access returns 404.
- Cross-user enrichment: scanning a product already scanned by someone else (matched by barcode, else exact name+brand+drug_form) gap-fills empty fields and unions ingredients across copies without exposing the other owner.
- Conflict results now include the user's products that contain each conflicting ingredient.
- Delete product: `DELETE /products/{id}` (owner-scoped), with buttons on the conflicts page and product detail page.

### Fixed
- Conflicts page now reads the real `/products/conflicts` API instead of stale `localStorage` string-matching, so its count matches the library badge.
- `GET /products` and `GET /products/{id}/conflicts` now require authentication.
- Capture upload rejects low-quality images with 422 (no orphan DB row); diary/streak/history show only analyzed, non-rejected captures.
- Signup persists `age` directly; profile setup no longer wipes an existing age.
- OCR dermatology-relevance flag parses string booleans correctly (`"false"` is no longer truthy).

### Tests
- Backend: `116 passed` (excludes live `test_postgres_integration`, which requires email/OTP — see Known Issues).
- Frontend `tsc --noEmit` clean.

### Known Issues
- OTP verification email fails to send: when using an unconfigured SMTP account, the server returns SMTP `535 BadCredentials`. Error handling is correct (registration returns a clean 503), but new-user registration cannot complete until a valid Gmail App Password or SMTP provider is set in `SMTP_PASSWORD`. Existing verified users (seeded) log in normally. Password reset uses the same SMTP and is affected too.

## 2026-06-20 - Admin Live Status Metrics

### Added
- Persisted access events for live total-access reporting in the admin portal, seeded from a 2,170 baseline.
- Admin status report now calculates registered, paid, free, and conversion metrics from database users.
- Routine completion is now a 30-day completion percentage based on checked routine steps versus expected active routine steps.

### Tests
- Verified admin metrics tests: `2 passed`.
- Verified admin portal build.

## 2026-06-20 - Permissive AI Capture Gate

### Changed
- Upload quality checks now keep focus and lighting scores for UI feedback but only reject when OpenCV cannot read the file or Haar cannot find a face.
- AI service face validation now only requires Haar face detection before model inference.
- Removed blocking brightness, face-size, centering, eye, and skin-ratio validation from the image analysis path.

### Tests
- Verified targeted backend tests: `25 passed`.

## 2026-06-11 - Routine, Chat, Validation, Survey Updates

### Added
- Routine responses now include parsed execution bullet items for the "Cach thuc hien" section.
- Default routine data now covers morning, noon, afternoon, and evening periods.
- Users can store multiple skin types through signup/profile/survey payloads.

### Fixed
- Signup age no longer creates a fake `01/01/yyyy` date of birth.
- Profile skin type values now match backend values, so the selected skin type displays correctly.
- Phone numbers are validated before profile updates.
- Chat fallback now answers by topic and frontend chat renders simple markdown instead of showing raw formatting characters.
- AI analysis now forwards detailed face/lighting validation errors from the model service.
- Trial signup buttons now allow clicks and show validation messages instead of silently staying disabled.

### Tests
- Verified backend targeted suite: `18 passed`.
- Verified frontend TypeScript: `pnpm typecheck`.

## 2026-06-09 - AI Analysis Quality Gate

### Changed
- Unified AI-service and backend upload face detection behind a shared strict detector adapter.
- Replaced the upload quality checker's multi-pass Haar fallback with single-pass `minNeighbors=5` detection.
- Added lightweight AI-service face validation tests and synthetic benchmark fixtures that do not import real model files.
- Removed heuristic skin scoring fallback. Backend now returns analysis error when AI service disabled, unavailable, or classifier probabilities missing.
- Upload flow now runs server-side Haar-cascade face detection and lighting/focus checks, then marks rejected captures so they cannot be analyzed.
- AI service now validates face presence, minimum brightness, overexposure, and face size before running models.
- Face validation now requires a centered frontal face with two detectable eyes and a minimum real-skin color ratio, reducing cartoon/object false positives.
- History page remains locked as a future feature but now shows separate Trial daily-journal and Pro morning/noon/afternoon/evening previews.

### Fixed
- Images without a detectable face no longer pass quality check or receive skin scores.
- Frontend no longer treats failed analysis as success.

## 2026-06-01 - Auth, Journal Lock, Chat Scope, Settings Cleanup

### Fixed
- **OTP resend lifecycle:** Resending registration OTP now invalidates previous unused registration OTPs. OTP verification also filters by `purpose='register'` and closes other pending OTPs after success.
- **Password reset lifecycle:** New reset requests invalidate older unused tokens. Successful reset invalidates all remaining unused reset tokens for the user.
- **Skin journal hard lock:** Backend `/history/*` endpoints now return 403 while journal is temporarily locked, preventing account-specific or direct API bypass.
- **Frontend reset dev flow:** Forgot-password dev preview now includes a direct button to open `/reset-password` with token and email.
- **Type gap:** Added `CaptureWithAnalysisResponse` frontend API type used by HomePage.

### Changed
- **Chatbot scope:** SkinSunny AI now accepts broader dermatology/skincare questions instead of only routine-related questions, while still refusing non-skin topics and keeping medical safety guardrails.
- **Settings cleanup:** Removed active Settings entries/routes for photo storage and data storage. Updated capture copy so it no longer points users to removed storage settings.

### Tests
- Added/updated backend tests for OTP resend invalidation, password reset token invalidation, and locked history endpoints.
- Verified backend: `pytest -q` passes (`68 passed`, `9 skipped`).
- Verified frontend: `pnpm typecheck` and `pnpm build` pass.

## 2026-05-16 — Signup Blank Page Bug Fix

### Fixed
- **Signup step transition blank page:** Backend validation errors (422 array `detail`, 400 string `detail`) were not handled correctly by the frontend catch blocks, which used brittle type assertions (`err.response?.data?.detail ?? fallback`). This caused blank-page failures when the backend returned structured error arrays.
  - Created `frontend/src/lib/api-error.ts` with `getApiErrorMessage()` — safely normalizes API errors (arrays, objects, strings) to strings for toast display. Handles `axios.isAxiosError` guard, array detail with `msg` fields, object detail with `message`/`msg` fields.
  - `SignupPage.tsx`: Added `validateStep1()` client-side validation (name, email, age, gender, password complexity) matching backend rules, preventing 422s from reaching catch blocks entirely. All 4 catch blocks now use `getApiErrorMessage(err, fallback)`.
  - `registerForOtp()` validates before API call, catching issues before they surface as HTTP errors.

### Tests
- **4 new tests** in `test_auth_security.py` (total now 11 tests in this file):
  - `test_dev_bypass_returns_token_and_user` — confirm `expose_otp_preview=True` returns token + user immediately
  - `test_production_mode_requires_otp` — confirm `expose_otp_preview=False` returns no token, no OTP leak
  - `test_weak_password_rejected` — confirm 422 array detail shape
  - `test_duplicate_email_rejected` — confirm 400 string detail shape

## 2026-05-16 — Signup TOS & Legal Pages

### Added
- **TermsPrivacyModal component:** Tabbed TOS/Privacy modal with mandatory checkbox gate, shown at signup step 4 before "Hoan tat". Replaces the old medical disclaimer + TOS combo page.
- **TOS page (`/settings/tos`):** Full 18-section Dieu khoan dich vu page rendered from shared constants.
- **Privacy Policy page (`/settings/privacy-policy`):** Full 16-section Chinh sach bao mat page rendered from shared constants.
- **Password rules box on signup:** Step 1 now shows password requirements (8+ chars, uppercase, lowercase, digit, special char) in a styled info box. Replaced the former refund policy box.
- **"Tai lieu phap ly" section in PrivacySettingsPage:** New card with links to `/settings/tos` and `/settings/privacy-policy`.
- **Shared constants file:** `tos-privacy-content.ts` with `TOS_SECTIONS` (18 sections) and `PRIVACY_SECTIONS` (16 sections), all content in Vietnamese.

### Changed
- **agents.md moved** from repo root to `docs/agents.md`.
- **Stale plans archived:** 6 folders moved to `plans/archive/`.

## 2026-05-16 — Security Cleanup and Testing

### Security
- **OTP preview disabled by default:** `expose_otp_preview` now defaults to `False` in `app.core.config.Settings`. Previously defaulted to `True`, which could leak OTP codes in production error responses.
- **Rate limiter uses real client IP:** `_get_real_ip` now reads the `X-Forwarded-For` header first instead of `request.client.host`, which reflected the reverse proxy IP rather than the actual client.
- **Non-root Docker user:** Dockerfile runs as `appuser` (uid 1000) instead of root. The `/app` directory and `var/uploads` are owned by `appuser`.
- **Production migration guard:** `0001_initial.py` downgrade raises `RuntimeError` in production to prevent accidental `DROP ALL TABLES`.

### Removed
- **Social login backend:** All social login endpoints (Google, Facebook) removed. Only email/password auth with OTP verification remains.
- **Coin system:** `CoinTransaction` table, `coin_balance` column on `users`, and `coin_cost` column on `ai_chat_messages` fully removed via migration `f4a5b6c7d8e9` using `IF EXISTS` guards to allow idempotent application.

### Fixed
- **PayOS webhook signature field name:** Changed from `body.get("signature", "")` to `body.get("sign", "")` to match the actual PayOS webhook payload field name. This was critical — all production payment webhooks were failing signature verification.

### Tests
- **28 new tests** across 4 files:
  - `test_auth_security.py` (7 tests) — OTP preview exposure, rate limiting on auth endpoints, registration input validation
  - `test_billing_subscription_flow.py` (11 tests) — Subscription creation, verification, instant-pro admin flow
  - `test_coin_system_removed.py` (5 tests) — Schema verification confirming coin tables/columns do not exist
  - `test_payos_activation_flow.py` (5 tests) — Webhook signature verification and deduplication
- Tests use in-memory SQLite with `StaticPool` and `check_same_thread=False` for TestClient compatibility
- Auth tests mock `send_otp_email` via `unittest.mock.patch`

### Migration
- **`f4a5b6c7d8e9`** — `remove_coin_system`: Drops `coin_transactions` table, `coin_balance` column from `users`, `coin_cost` column from `ai_chat_messages`. All operations guarded with `IF EXISTS` checks.
