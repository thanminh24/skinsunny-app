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


class TestHistoryFeatureEnabled:
    @classmethod
    def setup_class(cls):
        init_db()
        seed()

    def test_history_endpoints_are_available_for_authenticated_users(self):
        client = TestClient(app)
        headers = _auth_headers(client)

        for path in (
            '/api/v1/history/timeline',
            '/api/v1/history/chart',
            '/api/v1/history/ai-comment',
        ):
            resp = client.get(path, headers=headers)
            assert resp.status_code == 200

        compare_resp = client.get(
            '/api/v1/history/compare?left_capture_id=a&right_capture_id=b',
            headers=headers,
        )
        assert compare_resp.status_code == 404
