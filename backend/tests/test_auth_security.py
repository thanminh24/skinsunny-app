from __future__ import annotations

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.db import get_db
from app.core.limiter import _get_real_ip
from app.database.base import Base
from app.main import app
from app.modules.auth.models import AuthAccount, OTPVerification
from app.modules.users.models import User


@pytest.fixture()
def engine():
    eng = create_engine(
        'sqlite:///:memory:',
        future=True,
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
    Base.metadata.create_all(bind=eng)
    yield eng
    Base.metadata.drop_all(bind=eng)


@pytest.fixture()
def client(engine):
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )

    def _override_get_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _register(
    client: TestClient, email: str, password: str = 'Test1234!'
) -> dict:
    r = client.post(
        '/api/v1/auth/register',
        json={
            'email': email,
            'password': password,
            'full_name': 'Test User',
        },
    )
    return r.json()


def _verify_email(engine, email: str):
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user:
            user.is_email_verified = True
            db.commit()
    finally:
        db.close()


class TestAuthSecurity:
    @patch('app.modules.auth.router.settings.expose_otp_preview', False)
    def test_dev_reset_password_returns_404(self, client):
        r = client.post(
            '/api/v1/auth/dev-reset-password',
            json={
                'email': 'test@test.com',
                'new_password': 'Test1234!',
            },
        )
        assert r.status_code == 404

    def test_social_login_endpoint_removed(self, client):
        r = client.post(
            '/api/v1/auth/social-login',
            json={
                'provider': 'google',
                'provider_user_id': '123',
                'email': 'test@test.com',
                'full_name': 'Test',
            },
        )
        assert r.status_code in (404, 405)

    def test_rate_limiter_uses_forwarded_ip(self):
        from unittest.mock import MagicMock

        from starlette.requests import Request

        mock_req = MagicMock(spec=Request)
        mock_req.headers = {'X-Forwarded-For': '1.2.3.4, 10.0.0.1'}
        mock_req.client = MagicMock()
        mock_req.client.host = '172.17.0.1'

        ip = _get_real_ip(mock_req)
        assert ip == '1.2.3.4'

    def test_rate_limiter_falls_back_to_client_ip(self):
        from unittest.mock import MagicMock

        from starlette.requests import Request

        mock_req = MagicMock(spec=Request)
        mock_req.headers = {}
        mock_req.client = MagicMock()
        mock_req.client.host = '10.0.0.5'

        ip = _get_real_ip(mock_req)
        assert ip == '10.0.0.5'

    @patch('app.modules.auth.service.send_otp_email', return_value=True)
    def test_email_login_still_works(self, mock_send, client, engine):
        email = 'login-test@test.com'
        _register(client, email)
        _verify_email(engine, email)

        r = client.post(
            '/api/v1/auth/login',
            json={
                'email': email,
                'password': 'Test1234!',
            },
        )
        assert r.status_code == 200
        data = r.json()
        assert 'access_token' in data
        assert data['user']['email'] == email

    @patch('app.modules.auth.service.send_otp_email', return_value=True)
    def test_signup_login_full_cycle(self, mock_send, client, engine):
        email = 'cycle-test@test.com'
        reg = _register(client, email)
        assert 'user_id' in reg

        SessionLocal = sessionmaker(
            bind=engine, autoflush=False, autocommit=False, future=True
        )
        db = SessionLocal()
        user = db.query(User).filter(User.email == email).first()
        assert user is not None, 'User must exist after registration'
        user.is_email_verified = True
        db.commit()
        db.close()

        r = client.post(
            '/api/v1/auth/login',
            json={
                'email': email,
                'password': 'Test1234!',
            },
        )
        assert r.status_code == 200
        token = r.json()['access_token']

        r = client.get(
            '/api/v1/users/me', headers={'Authorization': f'Bearer {token}'}
        )
        assert r.status_code == 200
        assert r.json()['email'] == email

    def test_auth_account_model_still_present(self, engine):
        SessionLocal = sessionmaker(
            bind=engine, autoflush=False, autocommit=False, future=True
        )
        db = SessionLocal()
        account_count = db.query(AuthAccount).count()
        assert account_count >= 0
        db.close()

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_dev_bypass_returns_token_and_user(self, client):
        """When expose_otp_preview=True, register returns access_token + user immediately."""
        email = 'dev-bypass@test.com'
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'Dev Bypass',
                'age': 25,
                'gender': 'Female',
            },
        )
        assert r.status_code == 200
        data = r.json()
        assert 'access_token' in data, 'Dev bypass must return access_token'
        assert data['access_token'] is not None
        assert data['user'] is not None
        assert data['user']['email'] == email
        assert data['user']['age'] == 25

    @patch('app.modules.auth.service.settings.require_email_verification', True)
    @patch('app.modules.auth.service.settings.expose_otp_preview', False)
    @patch('app.modules.auth.service.send_otp_email', return_value=True)
    def test_production_mode_requires_otp(self, mock_send, client):
        """When expose_otp_preview=False, register returns no token and requires OTP."""
        email = 'prod-otp@test.com'
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'Prod OTP',
                'age': 30,
                'gender': 'Male',
            },
        )
        assert r.status_code == 200
        data = r.json()
        assert data.get('access_token') is None, (
            'Production mode must not return access_token'
        )
        assert data.get('otp_preview') is None, (
            'Production must not leak OTP preview'
        )

    @patch('app.modules.auth.service.settings.expose_otp_preview', False)
    @patch('app.modules.auth.service.send_otp_email', return_value=True)
    def test_resend_invalidates_previous_registration_otp(
        self, mock_send, client, engine
    ):
        email = 'resend-otp@test.com'
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'Resend OTP',
            },
        )
        assert r.status_code == 200

        SessionLocal = sessionmaker(
            bind=engine, autoflush=False, autocommit=False, future=True
        )
        db = SessionLocal()
        try:
            first_otp = (
                db.query(OTPVerification)
                .filter(OTPVerification.email == email)
                .order_by(OTPVerification.created_at.desc())
                .first()
            )
            assert first_otp is not None
            first_code = first_otp.otp_code
        finally:
            db.close()

        r = client.post('/api/v1/auth/resend-otp', json={'email': email})
        assert r.status_code == 200

        old_resp = client.post(
            '/api/v1/auth/verify-otp',
            json={'email': email, 'otp_code': first_code},
        )
        assert old_resp.status_code == 400

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_register_accepts_multiple_skin_types(self, client):
        email = 'multi-skin@test.com'
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'Multi Skin',
                'skin_type': 'oily',
                'skin_types': ['oily', 'sensitive'],
            },
        )
        assert r.status_code == 200
        data = r.json()
        assert data['user']['skin_type'] == 'oily'
        assert data['user']['skin_types'] == ['oily', 'sensitive']

    @patch('app.modules.auth.service.settings.expose_otp_preview', False)
    def test_weak_password_rejected(self, client):
        """Weak passwords are rejected with readable validation error."""
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': 'weakpw@test.com',
                'password': 'short',
                'full_name': 'Weak PW',
            },
        )
        assert r.status_code == 422
        data = r.json()
        assert 'detail' in data
        assert isinstance(data['detail'], list)

    @patch('app.modules.auth.service.settings.expose_otp_preview', True)
    def test_duplicate_email_rejected(self, client):
        """Duplicate email returns 400 with string detail."""
        email = 'dup@test.com'
        client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'First',
            },
        )
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'Second',
            },
        )
        assert r.status_code == 400
        data = r.json()
        assert 'detail' in data
        assert isinstance(data['detail'], str)
