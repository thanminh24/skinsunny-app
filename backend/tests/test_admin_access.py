"""Checks on who may open the admin pages and when demo logins exist."""

from __future__ import annotations

from http import HTTPStatus

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, settings
from app.core.db import Base, get_db
from app.core.security import create_access_token
from app.main import app
from app.make_admin import make_admin
from app.modules.routines.models import SkinCondition
from app.modules.users.models import User
from app.seed import seed

ADMIN_PAGES = [
    '/api/v1/admin/ux-analytics',
    '/api/v1/admin/status-report',
    '/api/v1/admin/payments',
]
DEMO_EMAIL = 'demo@skinsunny.app'


@pytest.fixture
def sessions(monkeypatch):
    """Points the app and the seed at an empty database in memory."""
    engine = create_engine(
        'sqlite:///:memory:',
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)

    def open_session():
        with factory() as db:
            yield db

    monkeypatch.setitem(app.dependency_overrides, get_db, open_session)
    monkeypatch.setattr('app.seed.SessionLocal', factory)
    yield factory
    engine.dispose()


def _headers_for(sessions, email: str, is_admin: bool) -> dict[str, str]:
    """Saves a user with this address and returns their login headers."""
    with sessions() as db:
        user = User(full_name='Access Check', email=email, is_admin=is_admin)
        db.add(user)
        db.commit()
        return {'Authorization': f'Bearer {create_access_token(user.id)}'}


@pytest.mark.parametrize('page', ADMIN_PAGES)
def test_demo_address_alone_is_not_an_admin(sessions, page) -> None:
    headers = _headers_for(sessions, DEMO_EMAIL, is_admin=False)
    response = TestClient(app).get(page, headers=headers)
    assert response.status_code == HTTPStatus.FORBIDDEN


@pytest.mark.parametrize('page', ADMIN_PAGES)
def test_any_admin_opens_admin_pages(sessions, page) -> None:
    headers = _headers_for(sessions, 'owner@test.local', is_admin=True)
    response = TestClient(app).get(page, headers=headers)
    assert response.status_code == HTTPStatus.OK


def test_seed_creates_no_login_when_switched_off(sessions, monkeypatch) -> None:
    monkeypatch.setattr(settings, 'demo_accounts_enabled', False)
    seed()
    with sessions() as db:
        assert db.query(User).count() == 0
        assert db.query(SkinCondition).count() > 0


def test_seed_twice_keeps_one_admin_and_one_trial_login(sessions) -> None:
    seed()
    seed()
    with sessions() as db:
        users = db.query(User).order_by(User.email).all()
        assert [(user.email, user.is_admin) for user in users] == [
            (DEMO_EMAIL, True),
            ('trial@skinsunny.app', False),
        ]


def test_login_tells_the_portal_who_is_an_admin(sessions) -> None:
    seed()
    client = TestClient(app)
    for email, is_admin in (
        (DEMO_EMAIL, True),
        ('trial@skinsunny.app', False),
    ):
        login = {'email': email, 'password': settings.demo_password}
        response = client.post('/api/v1/auth/login', json=login)
        assert response.json()['user']['is_admin'] is is_admin


def test_make_admin_gives_access_to_a_verified_user(sessions) -> None:
    with sessions() as db:
        db.add(
            User(
                full_name='Owner',
                email='owner@test.local',
                is_email_verified=True,
            )
        )
        db.commit()
        make_admin(db, 'owner@test.local')
        assert db.query(User).one().is_admin is True


def test_make_admin_refuses_an_unverified_user(sessions) -> None:
    with sessions() as db:
        db.add(
            User(
                full_name='Guest',
                email='guest@test.local',
                is_email_verified=False,
            )
        )
        db.commit()
        with pytest.raises(ValueError, match='verified'):
            make_admin(db, 'guest@test.local')


def test_demo_accounts_are_off_unless_asked_for(monkeypatch) -> None:
    monkeypatch.delenv('DEMO_ACCOUNTS_ENABLED', raising=False)
    assert Settings(_env_file=None).demo_accounts_enabled is False


def test_demo_accounts_need_a_password() -> None:
    wrong = Settings(
        _env_file=None, demo_accounts_enabled=True, demo_password=''
    )
    with pytest.raises(RuntimeError, match='DEMO_PASSWORD'):
        wrong.assert_production_secrets()


def test_demo_accounts_are_refused_in_production() -> None:
    wrong = Settings(
        _env_file=None,
        app_env='production',
        debug=False,
        secret_key='a-long-test-value',
        demo_accounts_enabled=True,
        demo_password='a-test-password',
    )
    with pytest.raises(RuntimeError, match='DEMO_ACCOUNTS_ENABLED'):
        wrong.assert_production_secrets()
