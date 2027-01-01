<div align="center">

# SkinSunny

### AI-Powered Skincare Companion

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![PyTorch](https://img.shields.io/badge/PyTorch-AI_Service-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docs.docker.com/compose)

**Take a daily selfie — get an AI-powered skin health score, acne heatmap, and personalised skincare routine.**

[Quick Start](#-quick-start) · [AI Service](#-ai-service) · [Production](#-production) · [Configuration](#-configuration) · [Testing](#-testing) · [API Docs](#-api-docs)

</div>

---

## Highlights

- **AI Face Analysis** — PyTorch segmentation + fastai classifier + HuggingFace acne severity; Haar-cascade face detection rejects non-face photos before scoring
- **Acne Heatmap Overlay** — visual overlay saved per analysis and displayed on the result screen
- **Daily Capture Flow** — webcam + file upload, permissive face-presence gate, 120 s AI timeout with progress animation
- **Personalised Routines** — generated from onboarding survey + latest analysis; AM/PM steps with product recommendations
- **AI Chat** — OpenRouter-backed skincare assistant with per-session context
- **Subscription Billing** — PayOS payment gateway; Trial (7-day) and Pro tiers
- **Legal Compliance** — full Vietnamese TOS (18 sections) and Privacy Policy (16 sections) with mandatory agreement gate at signup
- **Full Docker Stack** — one `docker compose up` starts frontend, backend, PostgreSQL, and AI service

---

## Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS 4, Radix UI, Vitest |
| **Backend** | FastAPI 0.115, SQLAlchemy 2, Alembic, PostgreSQL 16, JWT, pytest |
| **AI Service** | FastAPI microservice — PyTorch segmentation, fastai classifier, HuggingFace Transformers |
| **Infrastructure** | Docker Compose, nginx, Cloudflare (DDoS + SSL), Hostinger KVM, GitHub Actions CI/CD |

---

## Quick Start

```bash
docker compose up --build
```

| Endpoint | URL |
|----------|-----|
| App | `http://localhost:5173` |
| Admin portal | `http://localhost:5174` |
| Backend API | `http://localhost:5173/api/v1/` |
| Media files | `http://localhost:5173/media/` |

On first start the backend automatically runs `alembic upgrade head` and seeds the demo account.

### Demo Accounts

| Role | Email | Password | Access |
|------|-------|----------|--------|
| Admin (full access + dashboard) | `demo@skinsunny.app` | `Password123!` | Admin panel at `/skinsunny-panel` |
| Trial (full access, no admin) | `trial@skinsunny.app` | `Password123!` | All features, unlimited duration |

---

## Project Layout

```
.
├── backend/
│   ├── ai_service/          # AI inference microservice (PyTorch, fastai, HuggingFace)
│   ├── app/
│   │   ├── core/            # Config, security, rate limiter, storage, email
│   │   └── modules/         # auth, users, captures, routines, billing, ai_chat, …
│   ├── migrations/          # Alembic migration chain
│   ├── models/              # Local AI model directory (weights gitignored, see backend/models/README.md)
│   ├── .env.example         # Backend environment variables template
│   └── var/                 # Runtime uploads / model cache (gitignored)
├── frontend/                # Vite + React SPA
├── admin-portal/            # React + Vite Admin dashboard
├── .env.example             # Root compose vars template (POSTGRES_PASSWORD, PRELOAD_HF_MODEL)
├── docker-compose.yml       # Local development
├── docker-compose.prod.yml  # Production (pulls from GHCR)
├── .github/workflows/
│   └── deploy.yml           # CI/CD — builds images + deploys to production server
├── docs/                    # Architecture, deployment guide, code standards, changelog
└── plans/                   # Implementation plans
```

---

## AI Service

The `ai-service` container starts automatically with `docker compose up` and loads model weights from `backend/models/`:

| File | Size | Purpose |
|------|------|---------|
| `acnes_model.pth` | ~94 MB | Face segmentation — generates acne heatmap overlay |
| `face_problems_export.pkl` | ~99 MB | Face condition classifier (fastai) |

> **Note:** Due to GitHub file size recommendations, binary model weights are gitignored. Place pre-trained weights into `backend/models/` before starting (see `backend/models/README.md`). If omitted, the service runs in safe fallback mode.

The HuggingFace acne severity model (`imfarzanansari/skintelligent-acne`) is downloaded to a named Docker volume on first run.

**Startup:** backend waits for `ai-service` health check before starting. While models load (~60 s on first run), analysis requests wait for the model service or return an error instead of producing heuristic scores.

---

## Production Deployment

```
yourdomain.com → Cloudflare (DDoS + SSL) → Reverse Proxy (nginx) → Docker Compose
```

### CI/CD

Deployments are automated via GitHub Actions:
1. Builds Docker images for frontend, backend, AI service, and admin portal → pushes to GHCR
2. Pulls new images on the target host → restarts containers → prunes obsolete images

Manual trigger: GitHub → Actions → Build & Deploy → **Run workflow**

### Environment Configuration

Copy the example environment files and customize them for your target environment:

| Template | Destination | Used by |
|----------|-------------|---------|
| `.env.example` | `.env` | Root Docker Compose configuration |
| `backend/.env.example` | `backend/.env` | Backend service settings & secrets |
| `frontend/.env.example` | `frontend/.env` | Web frontend API endpoint |
| `admin-portal/.env.example` | `admin-portal/.env` | Admin portal API endpoint |

### Production Health Commands

```bash
# SSH into host
ssh -i ~/.ssh/your_deploy_key deploy@<YOUR_SERVER_IP>

# Container status
docker compose -f /opt/skinsunny/docker-compose.prod.yml ps

# Resource usage
docker stats --no-stream

# Logs
docker compose -f /opt/skinsunny/docker-compose.prod.yml logs --tail=50 backend
```

See [docs/deployment-guide.md](docs/deployment-guide.md) for full ops runbook — rollback, backups, SSL renewal, server reprovisioning.

---

## Local Development

**Backend** (without Docker):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python app/seed.py
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend:**

```bash
cd frontend
corepack enable
pnpm install
pnpm dev
```

> Set `VITE_API_BASE_URL=http://localhost:8000/api/v1` when running frontend against a local backend.

---

## Testing

**Backend unit tests** — SQLite in-memory, no stack needed:

```bash
cd backend && pytest -q
```

**Backend integration tests** — requires running stack:

```bash
cd backend
INTEGRATION_BASE_URL=http://localhost:5173/api/v1 pytest tests/test_postgres_integration.py -v
```

**Frontend:**

```bash
cd frontend
pnpm test       # Vitest unit tests
pnpm typecheck  # TypeScript check
pnpm build      # Production build check
```

---

## Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `POSTGRES_PASSWORD` | **required** | Database password |
| `SECRET_KEY` | **required** | JWT signing key — `openssl rand -hex 32` |
| `PRELOAD_HF_MODEL` | `true` (prod) | Bake HuggingFace model into image at build time |
| `AI_SERVICE_ENABLED` | `true` | Route analysis through AI service |
| `AI_SERVICE_TIMEOUT` | `120` | Seconds to wait for AI service before returning an analysis error |
| `OPENROUTER_API_KEY` | — | LLM for AI chat and skincare tips |
| `GEMINI_API_KEY` | — | Tip-of-the-day and product OCR |
| `PAYOS_CLIENT_ID/API_KEY/CHECKSUM_KEY` | — | PayOS payment gateway |
| `SMTP_*` | — | Email delivery for OTP |
| `REQUIRE_EMAIL_VERIFICATION` | `true` | Set in `backend/.env` (local) or `backend/.env.production` (prod). `false` = temporary bypass while SMTP is broken |
| `EXPOSE_OTP_PREVIEW` | `false` | Dev only: auto-verify + OTP/reset previews + `/auth/dev-reset-password` (forbidden in production) |
| `APP_ENV` | `development` | Set to `production` to enable migration guards |

---

## Auth Flow

- **Normal production (`REQUIRE_EMAIL_VERIFICATION=true`, `EXPOSE_OTP_PREVIEW=false`):** register sends OTP email via SMTP; user enters 6-digit code
- **Temporary production bypass (`REQUIRE_EMAIL_VERIFICATION=false`, `EXPOSE_OTP_PREVIEW=false`):** register auto-verifies and returns `access_token` + `user` immediately — no OTP row or email (use while SMTP is broken; re-enable after fix)
- **Dev (`EXPOSE_OTP_PREVIEW=true`):** register auto-verifies with OTP/reset previews and dev-reset endpoint — local convenience only

---

## Billing

| Tier | Duration | Access |
|------|----------|--------|
| Trial | 7 days | Full features |
| Pro | 30 days (renewable) | Full features |

Key endpoints: `POST /subscriptions/initiate` → PayOS checkout URL · `POST /webhooks/payos` → HMAC-verified webhook

---

## Security

| Area | Implementation |
|------|---------------|
| Rate limiting | slowapi — 200 req/min global; 10/min login & OTP; 5/min forgot-password |
| Security headers | CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy |
| CORS | Locked to `ALLOW_ORIGINS` |
| DDoS protection | Cloudflare proxy (Bot Fight Mode on, Security Level: Medium) |
| Scanner blocking | nginx returns 444 on common probe paths (`.env`, `swagger`, `graphql`, etc.) |
| Image validation | Magic byte check: JPEG, PNG, WEBP |
| Docker | Non-root `appuser` (uid 1000) |

---

## API Docs

With backend running:

| Interface | URL |
|-----------|-----|
| Swagger UI | `http://localhost:8000/docs` |
| ReDoc | `http://localhost:8000/redoc` |
| Liveness | `GET /health/live` |
| Readiness | `GET /health/ready` |

---

## Docker Reference

```bash
docker compose ps                    # service status
docker compose logs -f backend       # stream backend logs
docker compose logs -f ai-service    # stream AI service logs
docker compose down                  # stop all
docker compose down -v               # stop + wipe DB and uploads (fresh start)
```

> After `down -v`: clear `access_token` from browser localStorage before visiting the app.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Backend fails to start | `docker compose logs backend` — check migration error or missing env vars |
| Registration fails with 503 | `REQUIRE_EMAIL_VERIFICATION=true` and SMTP misconfigured — for **local dev** set `EXPOSE_OTP_PREVIEW=true`; for **production SMTP outage** set `REQUIRE_EMAIL_VERIFICATION=false` (temporary) |
| Page blank after `down -v` | Clear browser localStorage (`access_token`, `current_user`) then reload |
| Slow first AI analysis (~60 s) | Expected — models load on first request; frontend shows progress animation |
| Integration tests auto-skip | Start stack with `docker compose up` first |

---

<div align="center">

Built with ❤️ for EXE201m · SkinSunny Team

</div>
