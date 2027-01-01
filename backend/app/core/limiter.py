from __future__ import annotations

import os

from slowapi import Limiter
from starlette.requests import Request


def _get_real_ip(request: Request) -> str:
    forwarded = request.headers.get('X-Forwarded-For')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.client.host if request.client else 'unknown'


_enabled = os.environ.get('APP_ENV') != 'testing'
limiter = Limiter(
    key_func=_get_real_ip, default_limits=['200/minute'], enabled=_enabled
)
