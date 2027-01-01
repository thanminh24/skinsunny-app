from __future__ import annotations

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.db import SessionLocal
from app.core.security import hash_password
from app.database.init_db import init_db
from app.main import app
from app.modules.auth.models import AuthAccount, PasswordResetToken
from app.seed import seed

DEMO_EMAIL = 'demo@skinsunny.app'
DEMO_PASSWORD = 'Password123!'


def _login(client: TestClient) -> dict[str, str]:
    resp = client.post(
        '/api/v1/auth/login',
        json={'email': DEMO_EMAIL, 'password': DEMO_PASSWORD},
    )
    assert resp.status_code == 200
    token = resp.json()['access_token']
    return {'Authorization': f'Bearer {token}'}


class TestAuthPasswordReset:
    @classmethod
    def setup_class(cls):
        init_db()
        seed()

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_forgot_password_returns_token_preview(self):
        client = TestClient(app)
        resp = client.post(
            '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert 'message' in data
        assert 'reset_preview' in data

    def test_forgot_password_unknown_email_still_returns_200(self):
        client = TestClient(app)
        resp = client.post(
            '/api/v1/auth/forgot-password',
            json={'email': 'nonexistent@example.com'},
        )
        assert resp.status_code == 200

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_reset_password_with_valid_token(self):
        client = TestClient(app)
        preview_resp = client.post(
            '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
        )
        token = preview_resp.json().get('reset_preview')
        if not token:
            return  # skip if preview disabled

        resp = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': token,
                'new_password': 'NewPass123!',
            },
        )
        assert resp.status_code == 200
        assert resp.json()['message']

        # Restore original password so other tests aren't poisoned
        db = SessionLocal()
        try:
            auth = (
                db.query(AuthAccount)
                .filter(
                    AuthAccount.provider == 'email',
                    AuthAccount.provider_user_id == DEMO_EMAIL,
                )
                .first()
            )
            if auth:
                auth.password_hash = hash_password(DEMO_PASSWORD)
                db.commit()
        finally:
            db.close()

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_reset_password_token_expires_after_five_minutes(self):
        client = TestClient(app)
        before = datetime.now(timezone.utc)
        token = (
            client.post(
                '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
            )
            .json()
            .get('reset_preview')
        )
        assert token

        db = SessionLocal()
        try:
            reset = (
                db.query(PasswordResetToken)
                .filter(PasswordResetToken.token == token)
                .first()
            )
            assert reset is not None
            expires_at = (
                reset.expires_at
                if reset.expires_at.tzinfo
                else reset.expires_at.replace(tzinfo=timezone.utc)
            )
            assert (
                before + timedelta(minutes=4, seconds=50)
                <= expires_at
                <= before + timedelta(minutes=5, seconds=10)
            )

            reset.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
            db.commit()
        finally:
            db.close()

        resp = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': token,
                'new_password': 'NewPass123!',
            },
        )
        assert resp.status_code == 400

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_reset_password_token_can_only_be_used_once(self):
        client = TestClient(app)
        token = (
            client.post(
                '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
            )
            .json()
            .get('reset_preview')
        )
        assert token

        first = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': token,
                'new_password': 'NewPass123!',
            },
        )
        assert first.status_code == 200

        second = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': token,
                'new_password': 'NewPass456!',
            },
        )
        assert second.status_code == 400

        db = SessionLocal()
        try:
            auth = (
                db.query(AuthAccount)
                .filter(
                    AuthAccount.provider == 'email',
                    AuthAccount.provider_user_id == DEMO_EMAIL,
                )
                .first()
            )
            if auth:
                auth.password_hash = hash_password(DEMO_PASSWORD)
                db.commit()
        finally:
            db.close()

    def test_reset_password_invalid_token_returns_400(self):
        client = TestClient(app)
        resp = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': '0' * 64,
                'new_password': 'NewPass123!',
            },
        )
        assert resp.status_code == 400

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_new_reset_request_invalidates_previous_token(self):
        client = TestClient(app)
        first_resp = client.post(
            '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
        )
        second_resp = client.post(
            '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
        )
        first_token = first_resp.json().get('reset_preview')
        second_token = second_resp.json().get('reset_preview')
        if not first_token or not second_token:
            return

        old_resp = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': first_token,
                'new_password': 'NewPass123!',
            },
        )
        assert old_resp.status_code == 400

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_successful_reset_invalidates_other_unused_tokens(self):
        client = TestClient(app)
        token = (
            client.post(
                '/api/v1/auth/forgot-password', json={'email': DEMO_EMAIL}
            )
            .json()
            .get('reset_preview')
        )
        if not token:
            return

        resp = client.post(
            '/api/v1/auth/reset-password',
            json={
                'email': DEMO_EMAIL,
                'token': token,
                'new_password': 'NewPass123!',
            },
        )
        assert resp.status_code == 200

        db = SessionLocal()
        try:
            auth = (
                db.query(AuthAccount)
                .filter(
                    AuthAccount.provider == 'email',
                    AuthAccount.provider_user_id == DEMO_EMAIL,
                )
                .first()
            )
            if auth:
                auth.password_hash = hash_password(DEMO_PASSWORD)
            unused_count = (
                db.query(PasswordResetToken)
                .join(
                    AuthAccount,
                    AuthAccount.user_id == PasswordResetToken.user_id,
                )
                .filter(
                    AuthAccount.provider_user_id == DEMO_EMAIL,
                    PasswordResetToken.used == False,
                )
                .count()
            )
            db.commit()
        finally:
            db.close()
        assert unused_count == 0

    def test_change_password_wrong_current_returns_400(self):
        client = TestClient(app)
        headers = _login(client)
        resp = client.post(
            '/api/v1/auth/change-password',
            json={
                'current_password': 'WrongPass123!',
                'new_password': 'NewPass123!',
            },
            headers=headers,
        )
        assert resp.status_code == 400

    def test_change_password_success(self):
        client = TestClient(app)
        headers = _login(client)
        resp = client.post(
            '/api/v1/auth/change-password',
            json={
                'current_password': DEMO_PASSWORD,
                'new_password': 'NewPass456!',
            },
            headers=headers,
        )
        assert resp.status_code == 200
        # Change back
        client.post(
            '/api/v1/auth/change-password',
            json={
                'current_password': 'NewPass456!',
                'new_password': DEMO_PASSWORD,
            },
            headers=headers,
        )
