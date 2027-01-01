# SkinSunny Backend Production Guide

## 1. Required environment

Copy `.env.example` to `.env` and set at minimum:

```env
APP_ENV=production
DEBUG=false
SQL_ECHO=false
SECRET_KEY=replace-with-a-long-random-secret
POSTGRES_PASSWORD=replace-with-strong-password
DATABASE_URL=postgresql://skinsunny:replace-with-strong-password@db:5432/skinsunny
FRONTEND_URL=https://your-frontend-domain
ALLOW_ORIGINS=https://your-frontend-domain
PUBLIC_BASE_URL=https://your-api-domain
EXPOSE_OTP_PREVIEW=false
REQUIRE_EMAIL_VERIFICATION=true
# Temporary SMTP outage only: REQUIRE_EMAIL_VERIFICATION=false (auto-verify registration; no OTP leak)
SMTP_HOST=smtp-provider-host
SMTP_PORT=587
SMTP_USERNAME=your-smtp-user
SMTP_PASSWORD=your-smtp-password
SMTP_FROM_EMAIL=no-reply@your-domain
OPENROUTER_ENABLED=true
OPENROUTER_API_KEY=your-openrouter-key
OPENROUTER_CHAT_MODEL=google/gemini-2.5-flash
VLM_OCR_PROVIDER=openrouter
VLM_OCR_MODEL=google/gemini-2.5-flash
```

Keep `FACE_AI_ENABLED=false` until real model weights are in `backend/models/`.

## 2. Local run (Linux/macOS)

```bash
python -m pip install -r requirements.txt
python -m alembic upgrade heads
python -m app.seed
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## 3. Docker run

```bash
docker compose up -d --build
```

Migrations and seeding run automatically on container start.
To run manually inside a running container:

```bash
docker compose exec backend alembic upgrade heads
docker compose exec backend python -m app.seed
```

## 4. Health checks

```
GET /health
GET /health/live
GET /health/ready
```

`/health/ready` verifies database connectivity.

## 5. Media uploads

```
POST /api/v1/captures/upload
```

Supported types: `image/jpeg`, `image/png`, `image/webp`

Files stored under `UPLOAD_DIR`, served from `/media`.

## 6. Smoke checks

```bash
python -m pytest -q
```

Demo accounts are refused in production. To open the admin pages, register
and verify a normal account, then run:

```bash
python -m app.make_admin you@example.com
```

A database seeded by an older version may still hold `demo@skinsunny.app` and
`trial@skinsunny.app` with a password that was public. Delete both.

## 7. Temporary registration bypass (SMTP outage)

When Gmail SMTP returns `535 BadCredentials`, set in `backend/.env.production`:

```env
REQUIRE_EMAIL_VERIFICATION=false
```

Startup logs a warning when verification is disabled.

**Rollback after SMTP is fixed:**

1. Set `REQUIRE_EMAIL_VERIFICATION=true` in `backend/.env.production`.
2. Redeploy and restart the backend container.
3. Smoke-test: register a new email → OTP email received → verify → login.

Keep `EXPOSE_OTP_PREVIEW=false` in production always.

## 8. External services requiring real credentials

- SMTP provider for OTP email
- OpenRouter API key for chat, routine tips, dashboard tips, and VLM OCR
- Payment gateway credentials for live billing
- Real face-analysis model weights (`backend/models/`) for AI inference
