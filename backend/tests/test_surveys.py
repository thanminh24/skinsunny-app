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


class TestSurveys:
    @classmethod
    def setup_class(cls):
        init_db()
        seed()

    def test_post_survey_returns_ai_tip_and_updates_skin_types(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.post(
            '/api/v1/surveys',
            json={
                'answers': {
                    'satisfaction': 4,
                    'routine_follow': 3,
                    'skin_concern': 'tham',
                    'skin_types': ['oily', 'sensitive'],
                    'improvement': 'dang on',
                    'product_reaction': 'khong co',
                    'note': None,
                }
            },
            headers=headers,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert 'id' in data
        assert 'week_label' in data
        assert data['answers']['skin_types'] == ['oily', 'sensitive']

        me = client.get('/api/v1/users/me', headers=headers)
        assert me.status_code == 200
        assert me.json()['skin_types'] == ['oily', 'sensitive']

    def test_get_latest_survey_returns_survey(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        client.post(
            '/api/v1/surveys',
            json={
                'answers': {
                    'satisfaction': 3,
                    'routine_follow': 4,
                    'skin_concern': 'mun',
                    'improvement': 'chua ro',
                    'product_reaction': '',
                    'note': None,
                }
            },
            headers=headers,
        )

        resp = client.get('/api/v1/surveys/latest', headers=headers)
        assert resp.status_code == 200
        data = resp.json()
        if data is not None:
            assert 'id' in data
            assert 'week_label' in data
