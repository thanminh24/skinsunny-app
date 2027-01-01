from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.config import settings
from app.database.init_db import init_db
from app.main import app
from app.seed import seed


def main() -> None:
    init_db()
    seed()
    client = TestClient(app)
    checks: list[tuple[str, int]] = []

    def record(name: str, method: str, url: str, **kwargs):
        response = getattr(client, method)(url, **kwargs)
        checks.append((name, response.status_code))
        if response.status_code >= 400:
            print(f'{name}: {response.status_code} {response.text[:300]}')
        return response

    record('health', 'get', '/health')
    login = record(
        'auth.login',
        'post',
        '/api/v1/auth/login',
        json={
            'email': 'demo@skinsunny.app',
            'password': settings.demo_password,
        },
    )
    token = (
        login.json().get('access_token') if login.status_code == 200 else None
    )
    headers = {'Authorization': f'Bearer {token}'} if token else {}

    # GET endpoints
    for name, url in [
        ('users.me', '/api/v1/users/me'),
        ('settings.preferences', '/api/v1/settings/preferences'),
        ('settings.storage', '/api/v1/settings/storage'),
        ('dashboard.home', '/api/v1/dashboard/home'),
        ('captures.list', '/api/v1/captures'),
        ('history.timeline', '/api/v1/history/timeline'),
        ('history.chart', '/api/v1/history/chart'),
        ('routines.list', '/api/v1/routines'),
        ('surveys.latest', '/api/v1/surveys/latest'),
        ('products.list', '/api/v1/products'),
        ('chat.sessions', '/api/v1/chat/sessions'),
        ('billing.coins', '/api/v1/billing/coins/summary'),
        (
            'billing.subscription.current',
            '/api/v1/billing/subscriptions/current',
        ),
        (
            'billing.subscription.history',
            '/api/v1/billing/subscriptions/history',
        ),
        ('notifications.list', '/api/v1/notifications'),
    ]:
        record(name, 'get', url, headers=headers)

    # New POST endpoints
    record(
        'auth.forgot-password',
        'post',
        '/api/v1/auth/forgot-password',
        json={'email': 'demo@skinsunny.app'},
    )

    # POST /surveys
    record(
        'surveys.submit',
        'post',
        '/api/v1/surveys',
        json={
            'answers': {
                'satisfaction': 4,
                'routine_follow': 3,
                'skin_concern': 'thâm',
                'improvement': 'đang ổn',
                'product_reaction': 'không có',
                'note': None,
            }
        },
        headers=headers,
    )

    failed = [(name, status) for name, status in checks if status >= 400]
    for name, status in checks:
        marker = ' FAIL' if status >= 400 else ''
        print(f'{name}: {status}{marker}')
    raise SystemExit(1 if failed else 0)


if __name__ == '__main__':
    main()
