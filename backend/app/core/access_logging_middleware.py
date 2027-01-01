from __future__ import annotations

import hashlib
from datetime import datetime, timezone

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.core.config import settings
from app.core.db import SessionLocal
from app.core.security import decode_token
from app.modules.admin.models import AdminAccessEvent

_SKIP_PREFIXES = ('/health', '/media', '/static')
# The account path only deletes accounts; logging that keeps a dead user id.
ACCOUNT_PATH = '/api/v1/settings/account'
_SKIP_API_PREFIXES = ('/api/v1/admin',)


def _client_hash(request: Request) -> str | None:
    raw_ip = request.headers.get('x-forwarded-for', '').split(',')[0].strip()
    if not raw_ip and request.client:
        raw_ip = request.client.host
    if not raw_ip:
        return None
    return hashlib.sha256(
        f'{settings.secret_key}:{raw_ip}'.encode('utf-8')
    ).hexdigest()


def _user_id_from_request(request: Request) -> str | None:
    header = request.headers.get('authorization') or ''
    if not header.lower().startswith('bearer '):
        return None
    try:
        payload = decode_token(header.split(' ', 1)[1])
    except Exception:
        return None
    user_id = payload.get('sub')
    return str(user_id) if user_id else None


def _should_log(path: str) -> bool:
    if any(path.startswith(prefix) for prefix in _SKIP_PREFIXES):
        return False
    if any(path.startswith(prefix) for prefix in _SKIP_API_PREFIXES):
        return False
    return path != ACCOUNT_PATH


class AccessLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        path = request.url.path
        if _should_log(path):
            db = SessionLocal()
            try:
                db.add(
                    AdminAccessEvent(
                        user_id=_user_id_from_request(request),
                        method=request.method[:10],
                        path=path[:500],
                        status_code=response.status_code,
                        count_value=1,
                        client_hash=_client_hash(request),
                        user_agent=(request.headers.get('user-agent') or '')[
                            :255
                        ]
                        or None,
                        occurred_at=datetime.now(timezone.utc),
                    )
                )
                db.commit()
            except Exception:
                db.rollback()
            finally:
                db.close()
        return response
