from __future__ import annotations

import logging
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings
from app.core.db import get_db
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


class TestRegistrationEmailVerificationFlag:
    @patch(
        'app.modules.auth.service.settings.require_email_verification', False
    )
    @patch('app.modules.auth.service.settings.expose_otp_preview', False)
    @patch('app.modules.auth.service.send_otp_email', return_value=True)
    def test_registration_bypass_flag_returns_token_without_otp_or_email(
        self, mock_send, client, engine
    ):
        email = 'bypass-flag@test.com'
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'Bypass User',
                'age': 28,
                'gender': 'Female',
            },
        )
        assert r.status_code == 200
        data = r.json()
        assert data.get('access_token') is not None
        assert data.get('user') is not None
        assert data['user']['email'] == email
        assert data.get('otp_preview') is None
        assert data.get('onboarding_required') is True
        mock_send.assert_not_called()

        SessionLocal = sessionmaker(
            bind=engine, autoflush=False, autocommit=False, future=True
        )
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == email).first()
            assert user is not None
            assert user.is_email_verified is True
            account = (
                db.query(AuthAccount)
                .filter(
                    AuthAccount.user_id == user.id,
                    AuthAccount.provider == 'email',
                )
                .first()
            )
            assert account is not None
            otp_count = (
                db.query(OTPVerification)
                .filter(OTPVerification.email == email)
                .count()
            )
            assert otp_count == 0
        finally:
            db.close()

        login = client.post(
            '/api/v1/auth/login',
            json={'email': email, 'password': 'Test1234!'},
        )
        assert login.status_code == 200
        assert login.json().get('access_token') is not None

    @patch('app.modules.auth.service.settings.require_email_verification', True)
    @patch('app.modules.auth.service.settings.expose_otp_preview', False)
    @patch('app.modules.auth.service.send_otp_email', return_value=True)
    def test_registration_requires_otp_when_email_verification_enabled(
        self, mock_send, client, engine
    ):
        email = 'otp-required@test.com'
        r = client.post(
            '/api/v1/auth/register',
            json={
                'email': email,
                'password': 'Test1234!',
                'full_name': 'OTP Required',
            },
        )
        assert r.status_code == 200
        data = r.json()
        assert data.get('access_token') is None
        assert data.get('otp_preview') is None
        mock_send.assert_called_once()

        SessionLocal = sessionmaker(
            bind=engine, autoflush=False, autocommit=False, future=True
        )
        db = SessionLocal()
        try:
            otp_count = (
                db.query(OTPVerification)
                .filter(OTPVerification.email == email)
                .count()
            )
            assert otp_count == 1
            user = db.query(User).filter(User.email == email).first()
            assert user is not None
            assert user.is_email_verified is False
        finally:
            db.close()


class TestProductionConfigGuards:
    def test_production_blocks_expose_otp_preview(self):
        settings = Settings(
            app_env='production',
            secret_key='x' * 32,
            debug=False,
            expose_otp_preview=True,
            require_email_verification=True,
        )
        with pytest.raises(RuntimeError, match='EXPOSE_OTP_PREVIEW'):
            settings.assert_production_secrets()

    def test_production_allows_registration_bypass_but_blocks_otp_preview(
        self, caplog
    ):
        settings = Settings(
            app_env='production',
            secret_key='x' * 32,
            debug=False,
            expose_otp_preview=False,
            require_email_verification=False,
            demo_accounts_enabled=False,
        )
        with caplog.at_level(logging.WARNING):
            settings.assert_production_secrets()
        assert 'REQUIRE_EMAIL_VERIFICATION=false' in caplog.text
