from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text

from app.core.access_logging_middleware import AccessLoggingMiddleware
from app.core.config import settings
from app.core.db import engine
from app.core.limiter import limiter
from app.core.security_middleware import SecurityHeadersMiddleware
from app.modules.admin.router import router as admin_router
from app.modules.ai_chat.router import router as chat_router
from app.modules.auth.router import router as auth_router
from app.modules.billing.router import router as billing_router
from app.modules.captures.router import router as captures_router
from app.modules.dashboard.router import router as dashboard_router
from app.modules.feedback.router import router as feedback_router
from app.modules.history.router import router as history_router
from app.modules.notifications.router import router as notifications_router
from app.modules.products.router import router as products_router
from app.modules.routines.router import router as routines_router
from app.modules.settings.router import router as settings_router
from app.modules.surveys.router import router as surveys_router
from app.modules.users.router import router as users_router

settings.assert_production_secrets()

_is_dev = settings.app_env != 'production'
app = FastAPI(
    title=settings.app_name,
    version='0.1.0',
    docs_url='/docs' if _is_dev else None,
    redoc_url='/redoc' if _is_dev else None,
    openapi_url='/openapi.json' if _is_dev else None,
)

# Rate limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Security headers
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(AccessLoggingMiddleware)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list
    if settings.origins_list
    else ['http://localhost:3000'],
    allow_credentials=True,
    allow_methods=['GET', 'POST', 'PATCH', 'DELETE'],
    allow_headers=['Authorization', 'Content-Type'],
)

# Static files
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app.mount('/media', StaticFiles(directory=settings.upload_dir), name='media')
app.mount(
    '/static',
    StaticFiles(directory=Path(__file__).resolve().parent.parent / 'static'),
    name='static',
)


@app.get('/health')
def health() -> dict:
    return {
        'status': 'ok',
        'service': settings.app_name,
        'version': '0.1.0',
        'environment': settings.app_env,
    }


@app.get('/health/live')
def liveness() -> dict[str, str]:
    return {'status': 'ok'}


@app.get('/health/ready')
def readiness() -> dict:
    try:
        with engine.connect() as conn:
            conn.execute(text('SELECT 1'))
        db_status = 'ok'
    except Exception as exc:
        db_status = f'error: {exc}'

    ai_status = 'disabled'
    if settings.ai_service_enabled:
        try:
            import httpx

            resp = httpx.get(f'{settings.ai_service_url}/health', timeout=5)
            ai_status = 'ok' if resp.status_code == 200 else 'error'
        except Exception:
            ai_status = 'unreachable'

    return {
        'status': 'ready' if db_status == 'ok' else 'degraded',
        'database': db_status,
        'ai_service': ai_status,
    }


# Register all routers
_routers = [
    auth_router,
    users_router,
    settings_router,
    dashboard_router,
    captures_router,
    history_router,
    routines_router,
    products_router,
    chat_router,
    billing_router,
    notifications_router,
    surveys_router,
    feedback_router,
    admin_router,
]
for router in _routers:
    app.include_router(router, prefix=settings.api_prefix)
