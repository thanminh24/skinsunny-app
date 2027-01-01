# System Architecture

## Overview

SkinSunny is an AI-powered skincare companion composed of four primary services orchestrated via Docker Compose.

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Frontend   │───>│   Backend    │───>│  AI Service  │
│  (Vite+React)│    │  (FastAPI)   │    │  (FastAPI)   │
└──────────────┘    └──────┬───────┘    └──────────────┘
                           │
                     ┌─────┴──────┐
                     │ PostgreSQL │
                     └────────────┘
```

## Component Details

### Frontend (port 5173)

- Vite + React 18 + TypeScript SPA
- Tailwind CSS 4 and Radix UI components
- Handles: face capture flow, dashboard, skincare routines, chat, billing UI

### Backend (port 8000)

- **Framework:** FastAPI
- **ORM:** SQLAlchemy with Alembic migrations
- **Auth:** Email/password with OTP verification, JWT tokens
- **Security:** Rate limiting (`X-Forwarded-For` client IP), security headers, non-root Docker user
- **Payments:** PayOS integration for subscription billing
- **Storage:** Local file uploads under `var/uploads/`

### AI Service (port 8001)

- Separate FastAPI microservice for face segmentation and classification
- Uses PyTorch, fastai, and HuggingFace assets
- Backend rejects analysis when AI service or classifier model is unavailable, preventing non-model scores
- Face validation is split from model loading so face-presence checks can be tested without importing heavy model dependencies
- Upload and AI-service validation only block when images cannot be decoded or Haar cannot find a face; focus, lighting, centering, eye, and skin-ratio checks are non-blocking

### PostgreSQL (port 5432)

- Primary application database
- All schema managed through Alembic migrations
- Production downgrade guard on `0001_initial.py`

## Startup Flow

The `start.sh` entrypoint (used in the Dockerfile) performs:

1. **Alembic head count check** — detects branched migration history (multiple heads) and fails with a clear diagnostic message. This prevents deploying a forked migration tree.
2. **`alembic upgrade head`** — applies all pending migrations
3. **`python -m app.seed`** — seeds reference data
4. **`exec uvicorn app.main:app`** — starts the application

## Request Flow

### Face Analysis Flow

```
Frontend ──POST /captures/──> Backend ──POST /analyze──> AI Service
                                  │                          │
                                  │<── analysis result ──────┘
                                  │
                            <── response with analysis + recommendations
```

### Auth Flow

```
Frontend ──POST /auth/register──> Backend
                                  │  generates OTP, sends email
                                  │  returns RegisterResponse
Frontend ──POST /auth/verify-otp──> Backend
                                   │  activates account
                                   │  returns JWT tokens
```

### Billing Flow

```
Frontend ──POST /billing/subscriptions/initiate──> Backend ──PayOS API──> Checkout URL
                                                    │
Frontend ──POST /billing/subscriptions/verify───> Backend ──PayOS API──> Payment status
                                                    │
PayOS ────POST /billing/webhooks/payos──────────> Backend
                                                    │  verifies signature ("signature") 
                                                    │  deduplicates via PayOSWebhookLog
                                                    │  activates subscription
```

## Module Organization

```
backend/app/
├── main.py                 # FastAPI app creation, middleware, routers
├── core/
│   ├── config.py           # Pydantic Settings (env vars)
│   ├── db.py               # SQLAlchemy engine + session
│   ├── security.py         # JWT, password hashing
│   └── limiter.py          # slowapi rate limiter (X-Forwarded-For)
├── database/
│   ├── base.py             # DeclarativeBase
│   └── init_db.py          # Model imports for alembic
├── modules/
│   ├── auth/               # Register, login, OTP, password reset
│   ├── users/              # User profiles
│   ├── billing/            # Subscriptions, PayOS webhooks
│   ├── captures/           # Face photo uploads and analysis
│   ├── routines/           # Skincare routines
│   ├── ai_chat/            # AI chat conversations
│   ├── feedback/           # Messages from the feedback form
│   ├── products/           # Skincare product catalog
│   ├── notifications/      # User notifications
│   └── settings/           # User preferences
├── seed.py                 # Reference data seeding
└── static/                 # Served static files
```

## Security Architecture

| Layer | Mechanism |
|-------|-----------|
| Transport | HTTPS (production), security headers |
| Auth | JWT access token, PBKDF2 password hashing |
| Rate limiting | `X-Forwarded-For` client IP, 200 req/min default |
| Container | Non-root `appuser` (uid 1000) |
| Migrations | Downgrade blocked in production |
| OTP | `expose_otp_preview` defaults to `False` |

## Configuration

Runtime configuration is managed through environment variables parsed by `app.core.config.Settings`. Key variables are documented in the backend `.env.example`.
