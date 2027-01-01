# SkinSunny — Agent Briefing & Repo State

> Last updated: 2026-05-16
> Stack: React 18 + Vite 6 (TypeScript) · FastAPI 0.115 · PostgreSQL 16 · Docker Compose
> Alembic head: `e3f4a5b6c7d8` (add_is_admin_to_users)

---

## Deployment Context

- **Private KVM server** — only port `5173` exposed externally (nginx → SPA + API proxy)
- **Private GitHub repo** — `.env` and `backend/.env` are committed intentionally (deployment pattern)
- **Docker Compose stack**: `frontend` (nginx:5173), `backend` (uvicorn:8000), `ai-service` (uvicorn:8001), `db` (postgres:5432 — internal only)
- **Branch workflow**: `master` = working branch; `v2branch` = main remote branch (user pushes manually)

---

## Migration Chain

```
0001_initial
  └─ c4d5e6f7a8b9 (users/subscriptions base)
       └─ 1c2d3e4f5a6b (trial/pro plan tracking)
            └─ d2e3f4a5b6c7 (payos_webhook_log + subscriptions.payos_payment_link_id)
                 └─ e3f4a5b6c7d8 (users.is_admin)  ← HEAD
```

Next migration must use `down_revision = "e3f4a5b6c7d8"`.

---

## Feature Status

### Legend
| Status | Meaning |
|--------|---------|
| ✅ Full | Wired end-to-end — backend + frontend complete |
| ⚠️ Partial | Core logic works, missing config or secondary flows |
| ❌ Stub | UI exists but backend absent or behind toast |
| 🗑️ Removed | Intentionally removed; dead code being cleaned up |

---

### Authentication & Account

| Feature | Status | Notes |
|---------|--------|-------|
| Email/password signup | ✅ Full | Min 8 chars, uppercase + lowercase + number/special; TermsPrivacyModal gate at step 4 |
| Login + JWT token | ✅ Full | 7-day token in `localStorage` |
| Forgot password (OTP) | ⚠️ Partial | OTP flow backend complete; SMTP not configured; `EXPOSE_OTP_PREVIEW` controls dev bypass |
| Change password | ✅ Full | Old password verified |
| Delete account | ✅ Full | Hard delete with CASCADE |
| Google OAuth | ❌ Stub → 🗑️ Removing | Button shows toast; backend being removed (plan `260516-security-cleanup-and-testing` Phase 2) |
| Apple Sign In | ❌ Stub → 🗑️ Removing | Same as Google |
| `dev-reset-password` endpoint | ⚠️ Was live | `EXPOSE_OTP_PREVIEW=true` was set — **must be set to `false`** (Phase 1 of cleanup plan) |

---

### Subscription & Billing

| Feature | Status | Notes |
|---------|--------|-------|
| PayOS payment gateway | ✅ Full | Fixed 2026-05-15 — webhook signature, dedup, verify endpoint, admin gates |
| PayOS webhook activation | ✅ Full | HMAC over all fields; `PayOSWebhookLog` dedup; `SELECT FOR UPDATE` on activation |
| PayOS verify endpoint | ✅ Full | `POST /billing/subscriptions/verify` — frontend calls on return from PayOS |
| SePay integration | 🗑️ Removed | Deleted 2026-05-15 (plan `260515-payos-activation-fix` Phase 4) |
| `/subscriptions/instant-pro` | ✅ Secured | Admin-gated since 2026-05-15 (was live security hole) |
| `/subscriptions/change` | ✅ Secured | Admin-gated since 2026-05-15 |
| Coin purchase / coin system | 🗑️ Removed | Intentionally removed; cleanup in progress (plan `260516` Phase 3) |
| Subscription tiers | ✅ Full | Free + Pro; 1/3/6/12-month durations |

---

### AI Skin Analysis

| Feature | Status | Notes |
|---------|--------|-------|
| Core 8 scores + derived scores | ✅ Full | overall, hydration, brightness, texture, pores, acne, dark_spots, wrinkle |
| AI inference service | ✅ Full | PyTorch segmentation + fastai classifier + HuggingFace acne; Docker `service_healthy` dependency |
| Heuristic fallback | Removed | Analysis fails if AI service/classifier unavailable |
| Acne heatmap overlay | ✅ Full | `heatmap_url` in analysis response |
| Analysis timeout | ✅ Full | 120s request timeout (fixed 2026-05-15 — was 30s, causing cascade timeout) |
| AI service startup check | ✅ Full | `/health/detail` endpoint; model availability logged at startup |

---

### Other Features

| Feature | Status | Notes |
|---------|--------|-------|
| Onboarding survey | ✅ Full | Drives routine generation |
| Daily captures | ✅ Full | Webcam + file upload; magic byte validation; path traversal guard |
| History & progress | ✅ Full | Timeline, trend charts, comparison |
| Skincare routine | ✅ Full | AI-generated; edit; step completion |
| AI chat | ✅ Full | Multi-session; OpenRouter LLM; coin_cost field being removed |
| Product library | ✅ Full | OCR ingredient scan (Gemini key required) |
| Notifications | ⚠️ Partial | In-app works; SMTP not configured |
| Settings | ✅ Full | Profile, password, privacy, photo storage, notification, email, data, export, delete account, legal docs |
| TOS page | ✅ Full | `/settings/tos` — 18-section Dieu khoan dich vu from shared constants |
| Privacy Policy page | ✅ Full | `/settings/privacy-policy` — 16-section Chinh sach bao mat from shared constants |
| TermsPrivacyModal | ✅ Full | Tabbed TOS/Privacy modal with checkbox gate; shown at signup step 4 |
| Expert directory | ❌ Stub | Mock data; no backend |
| Email delivery | ⚠️ Partial | SMTP client wired; no credentials in dev/prod |

---

## Active Plans

### `260515-payos-activation-fix` — **code-complete**
Fixed PayOS payment → Pro activation pipeline.
- Webhook HMAC signature rewritten (was signing 3 fields, PayOS signs ~16)
- `PayOSWebhookLog` dedup table; `SELECT FOR UPDATE` on activation
- `POST /billing/subscriptions/verify` endpoint added
- SePay code deleted; admin gates on backdoor endpoints
- `SubscriptionPayment` row written on activation
- **Still pending**: Phase 0 manual checklist (verify PayOS dashboard webhook URL points to public backend)

### `260516-security-cleanup-and-testing` — **pending** ← NEXT TO EXECUTE
4-phase plan to address audit findings + remove deprecated code + add deep tests.

| Phase | What | Priority |
|-------|------|----------|
| 1 | Fix `EXPOSE_OTP_PREVIEW=false`, non-root Dockerfile, rate limiter proxy IP, migration downgrade guard | P1 — do first |
| 2 | Remove social login backend endpoint + service | P2 |
| 3 | Remove coin system (models, columns, migration to drop DB objects) | P2 |
| 4 | Deep test suite — auth security, full PayOS lifecycle, coin removal verification | P1 |

Phase 1 deploys independently. Phases 2+3 deploy together (both have migrations). Phase 4 runs after all code changes.

---

## Inactive / Completed Plans

| Plan | Status | Summary |
|------|--------|---------|
| `260501-2243-ai-analysis-heatmap-handoff` | completed | Heatmap overlay E2E |
| `260503-0833-docker-image-size-reduction` | code-complete (66%) | Phases 1-2 done; Phase 3 needs manual build verification |
| `260503-0925-credentials-and-supply-chain-hardening` | in-progress | Postgres default password, `.env.example` key scrub, pip hash pinning |
| `260515-1824-fix-ai-analysis-cascade-timeout` | pending (superseded) | AI timeout raised to 120s in docker-compose; model files moved to `backend/models/`; plan predates the actual fix |

---

## Security Audit Status

Full audit: `plans/reports/security-audit-260515-backend-ai-db.md`

### Active issues — fix in plan `260516`
| ID | Finding | Fix |
|----|---------|-----|
| C4 | `EXPOSE_OTP_PREVIEW=true` in `.env` — dev reset bypass is LIVE | Phase 1: set false |
| C1 | Backend Dockerfile runs as root | Phase 1: add `USER appuser` |
| M2 | Rate limiter keys on nginx IP, not real client | Phase 1: X-Forwarded-For |
| H9 | `alembic downgrade -1` drops all tables in production | Phase 1: RuntimeError guard |
| H5/H6 | Social login auto-verifies email; no rate limit | Phase 2: delete endpoint |

### Deferred — before email integration ships
| ID | Finding |
|----|---------|
| C5 | Password reset tokens stored in plaintext |
| H10 | OTP codes stored in plaintext |

### Resolved / Not applicable
| ID | Status |
|----|--------|
| C3 | Coin system zeroed — resolved (intentional removal) |
| C6 | `.env` in git — acknowledged, won't fix (private repo) |
| H3/H4 | Health endpoint info leak — not applicable (backend port internal only) |
| H7 | AI service no auth — not applicable (Docker internal network) |
| H8 | Prompt injection — low impact for skincare chatbot |
| H11/H12 | Performance issues — not security |

---

## Key Architectural Facts for Coding Agents

### Auth
- All auth accounts (email AND social) stored in `AuthAccount` table with `provider` field
- Email users: `AuthAccount.provider = 'email'`, `provider_user_id = user.email`
- Social login endpoint `POST /auth/social-login` is being removed (deprecated) — **do not add callers**
- JWT: 7-day expiry, no revocation, `SECRET_KEY` from env

### Billing / Subscriptions
- `subscription.payment_method` stores numeric orderCode as string
- `subscription.payos_payment_link_id` stores PayOS UUID (needed for GET verification)
- `PayOSWebhookLog.order_code` has UNIQUE constraint — dedup via IntegrityError
- `activate_subscription_from_payment()` uses `SELECT FOR UPDATE` — thread-safe
- `users.is_admin` column exists — `get_admin_user` dep in `deps.py` enforces admin gates

### Coin System
- **Intentionally removed from product** — all coin code is dead weight
- `users.coin_balance`, `CoinTransaction` table, `ai_chat_messages.coin_cost` are being dropped
- Do NOT add any new coin-related code

### AI Service
- Local model weights in `backend/models/` (`acnes_model.pth` and `face_problems_export.pkl`) are gitignored; see `backend/models/README.md`
- Health check: `GET http://ai-service:8001/health` and `GET http://ai-service:8001/health/detail`
- Timeout: 120s (`AI_SERVICE_TIMEOUT=120` in docker-compose, overrides `.env`)
- Startup: backend waits for `ai-service` healthy before starting

### Database
- PostgreSQL 16, internal Docker network only
- Alembic migrations auto-run on backend container start via `CMD`
- Current head: `e3f4a5b6c7d8`
- Use `inspector` guards (`IF NOT EXISTS` pattern) in all migrations

### Frontend
- React 18 + TypeScript + Vite; API calls via `apiClient` (Axios wrapper)
- Types in `frontend/src/lib/api-types.ts`
- **Error handling:** Always use `getApiErrorMessage(err, fallback)` from `src/lib/api-error.ts` in catch blocks. It safely normalizes backend error shapes (array detail with `msg` fields, object detail with `message`/`msg`, plain strings). Never use raw `err.response?.data?.detail ?? fallback`.
- Payment return URL handling in `SubscriptionPage.tsx` — reads `code`, `cancel`, `orderCode` from URL params

---

## Future Work (not yet planned)

- **Email integration** — SMTP credentials + OTP/reset token delivery; at that point also fix C5/H10 (hash tokens before storage)
- **Expert directory** — backend for expert listing and booking
- **Push / real-time notifications** — WebSocket or push service
- **Docker image size reduction** — plan `260503` Phase 3 pending
- **`credentials-and-supply-chain-hardening`** — plan `260503-0925` in-progress
