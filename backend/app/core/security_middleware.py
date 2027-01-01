"""Security headers middleware for FastAPI."""

from __future__ import annotations

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

# CSP allows same-origin scripts/styles plus the CDN assets Vite generates.
# Tightened to disallow inline eval and untrusted origins.
_CSP = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline'; "  # unsafe-inline needed for Vite-injected chunks
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob: https:; "  # blob: for webcam captures, https: for CDN avatars
    "connect-src 'self' https://openrouter.ai https://generativelanguage.googleapis.com; "
    "font-src 'self'; "
    "object-src 'none'; "
    "frame-ancestors 'none';"
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-XSS-Protection'] = '1; mode=block'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        response.headers['Permissions-Policy'] = 'camera=(self), microphone=()'
        response.headers['Content-Security-Policy'] = _CSP
        # HSTS — 1 year; only meaningful over HTTPS but harmless over HTTP
        response.headers['Strict-Transport-Security'] = (
            'max-age=31536000; includeSubDomains'
        )
        response.headers['X-API-Version'] = '0.1.0'
        return response
