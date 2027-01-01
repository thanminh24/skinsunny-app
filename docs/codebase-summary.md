# Codebase Summary

Generated from `repomix-output.xml` on 2026-05-15. Updated 2026-05-16 with security cleanup and OTP bypass changes.

## Snapshot

- Total files: 338
- Total repository tokens: 636,313
- Largest token sources: backend dependency locks and skincare knowledge base CSV data
- Current docs tree: a single journal entry plus this summary

## What This Repository Is

SkinSunny is an AI-powered skincare companion with:

- A React + TypeScript frontend
- A FastAPI backend
- A separate AI inference service
- PostgreSQL persistence
- Docker Compose orchestration for local and demo runs

The app centers on face analysis, skincare routine generation, chat, and subscription billing.

## Main Runtime Areas

### Frontend

- Vite + React 18 + TypeScript SPA
- Tailwind CSS 4 and Radix UI components
- Handles capture flow, dashboard views, routines, chat, and billing UI

### Backend

- FastAPI application under `backend/app`
- SQLAlchemy models and Alembic migrations
- JWT auth (email/password only; social login backend removed), rate limiting (uses `X-Forwarded-For` header for real client IP), security headers, and static media serving
- Feature modules are split by domain under `backend/app/modules`

### AI Service

- Separate FastAPI microservice for face segmentation and classification
- Uses PyTorch, fastai, and HuggingFace assets
- Backend rejects analysis when the AI service or classifier model is unavailable; no heuristic skin score is produced

### Data and Infra

- PostgreSQL is the primary database
- Docker Compose wires frontend, backend, DB, and AI service together
- Local model files live under `backend/models/`
- Dockerfile runs as non-root `appuser` (uid 1000), entrypoint is `start.sh`
- `start.sh` validates single Alembic head before running `alembic upgrade head`, then seeds and starts uvicorn
- `0001_initial.py` downgrade is blocked in production to prevent accidental table drops

## Billing And PayOS

Billing is implemented in `backend/app/modules/billing/` and is PayOS-centered. The deprecated coin system (CoinTransaction, coin_balance, coin_cost) was removed in migration `f4a5b6c7d8e9` with `IF EXISTS` guards.

Key behavior:

- `subscriptions/initiate` creates a pending subscription and returns a PayOS checkout URL
- `subscriptions/verify` rechecks PayOS payment status after checkout return and can activate the subscription
- `webhooks/payos` verifies webhook signatures (field `signature`, or `sign` as in older messages) and deduplicates repeated deliveries
- `subscriptions/instant-pro` is admin-only and grants Pro access for support workflows

Relevant state is persisted through subscription tables and a PayOS webhook log table.

The billing flow depends on the PayOS settings defined in the backend env template.

## Configuration Notes

- Required startup secret for production
- Database connection configured through the backend env file
- Frontend CORS origins controlled through the backend config
- AI service routing controlled through backend config flags and URL settings
- **`EXPOSE_OTP_PREVIEW=true`** (current dev setting) — backend auto-verifies email on `/auth/register` and returns `access_token` + `user` directly, skipping the OTP email step. Frontend detects `data.access_token && data.user` and advances to step 2. `ForgotPasswordPage.tsx` also exposes the reset token preview on-screen for dev convenience.
- **`EXPOSE_OTP_PREVIEW=false`** (production) — backend sends a real OTP email via SMTP; frontend shows the OTP entry form. Requires SMTP configured in `.env`. The OTP UI in `SignupPage.tsx` is kept as the fallback for this mode.

## Testing Surface

Primary test coverage is split across:

- Backend unit tests (32 tests in 5 files covering auth security, billing flow, coin system removal, PayOS activation, signup validation)
- Backend PostgreSQL integration tests
- Frontend unit tests, type checking, and production build
- Frontend error utilities: `src/lib/api-error.ts` provides `getApiErrorMessage()` for safe normalization of API error responses (arrays, objects, strings) to display strings. All toast-displayed errors should use this helper instead of raw `err.response?.data?.detail`.

Backend tests use in-memory SQLite with `StaticPool` + `connect_args={"check_same_thread": False}` for TestClient compatibility. Auth tests mock `send_otp_email` via `@patch`.

## Operational Notes

- The README is the main setup guide today
- The backend env template is the source of truth for local backend config
- `docs/project-changelog.md` tracks notable changes
