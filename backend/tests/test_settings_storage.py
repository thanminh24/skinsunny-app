from __future__ import annotations

from fastapi.testclient import TestClient

from app.database.init_db import init_db
from app.main import app
from app.seed import seed

DEMO_EMAIL = 'demo@skinsunny.app'
DEMO_PASSWORD = 'Password123!'


def _auth_headers(client: TestClient) -> dict[str, str]:
    resp = client.post(
        '/api/v1/auth/login',
        json={'email': DEMO_EMAIL, 'password': DEMO_PASSWORD},
    )
    assert resp.status_code == 200
    return {'Authorization': f'Bearer {resp.json()["access_token"]}'}


class TestSettingsStorage:
    @classmethod
    def setup_class(cls):
        init_db()
        seed()

    def test_storage_quota_returns_fields(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.get('/api/v1/settings/storage', headers=headers)
        assert resp.status_code == 200
        data = resp.json()
        assert 'used_mb' in data
        assert 'quota_mb' in data
        assert 'photo_count' in data
        assert 'plan_type' in data
        assert data['quota_mb'] in (500.0, 5000.0)
