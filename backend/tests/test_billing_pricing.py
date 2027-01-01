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


class TestBillingPricing:
    @classmethod
    def setup_class(cls):
        init_db()
        seed()

    def test_get_current_subscription(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.get(
            '/api/v1/billing/subscriptions/current', headers=headers
        )
        assert resp.status_code == 200

    def test_initiate_pro_1month(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.post(
            '/api/v1/billing/subscriptions/initiate',
            json={
                'plan_type': 'pro',
                'billing_cycle': '1month',
            },
            headers=headers,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data['amount_vnd'] == 69000
        assert data['status'] == 'pending_payment'

    def test_initiate_pro_3month(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.post(
            '/api/v1/billing/subscriptions/initiate',
            json={
                'plan_type': 'pro',
                'billing_cycle': '3month',
            },
            headers=headers,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data['amount_vnd'] == 169000

    def test_initiate_pro_12month(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.post(
            '/api/v1/billing/subscriptions/initiate',
            json={
                'plan_type': 'pro',
                'billing_cycle': '12month',
            },
            headers=headers,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data['amount_vnd'] == 599000

    def test_initiate_unknown_plan_returns_400(self):
        client = TestClient(app)
        headers = _auth_headers(client)
        resp = client.post(
            '/api/v1/billing/subscriptions/initiate',
            json={
                'plan_type': 'nonexistent',
                'billing_cycle': '1month',
            },
            headers=headers,
        )
        assert resp.status_code == 400
