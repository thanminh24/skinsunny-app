from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.db import get_db
from app.core.security import create_access_token
from app.database.base import Base
from app.main import app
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


def _make_user(engine, email: str = 'coin-test@test.com') -> tuple[User, str]:
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )
    db = SessionLocal()
    try:
        user = User(
            full_name='Coin Test',
            email=email,
            skin_concerns=[],
            is_email_verified=True,
            onboarding_completed=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_access_token(user.id)
        return user, token
    finally:
        db.close()


class TestCoinSystemRemoved:
    def test_user_has_no_coin_balance_in_response(self, client, engine):
        user, token = _make_user(engine, 'coin-resp@test.com')
        r = client.get(
            '/api/v1/users/me', headers={'Authorization': f'Bearer {token}'}
        )
        assert r.status_code == 200
        data = r.json()
        assert 'coin_balance' not in data

    def test_coin_transactions_table_gone(self, engine):
        inspector = sa_inspect(engine)
        assert 'coin_transactions' not in inspector.get_table_names()

    def test_coin_balance_column_gone(self, engine):
        inspector = sa_inspect(engine)
        cols = {col['name'] for col in inspector.get_columns('users')}
        assert 'coin_balance' not in cols

    def test_coin_cost_column_gone(self, engine):
        inspector = sa_inspect(engine)
        cols = {
            col['name'] for col in inspector.get_columns('ai_chat_messages')
        }
        assert 'coin_cost' not in cols

    def test_ai_chat_message_response_has_no_coin_cost(self, client, engine):
        user, token = _make_user(engine, 'coin-chat@test.com')

        r = client.post(
            '/api/v1/chat/sessions',
            json={
                'title': 'Test Session',
                'session_type': 'general',
            },
            headers={'Authorization': f'Bearer {token}'},
        )
        assert r.status_code == 200
        session_id = r.json()['id']

        r = client.post(
            f'/api/v1/chat/sessions/{session_id}/messages',
            json={
                'content': 'Hello',
            },
            headers={'Authorization': f'Bearer {token}'},
        )
        assert r.status_code == 200
        data = r.json()
        messages = data if isinstance(data, list) else [data]
        for msg in messages:
            assert 'coin_cost' not in msg
