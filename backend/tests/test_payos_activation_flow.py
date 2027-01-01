from __future__ import annotations

import asyncio
import hashlib
import hmac
from datetime import datetime, timezone

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.core.deps import get_admin_user
from app.database.base import Base
from app.modules.billing.models import (
    PayOSWebhookLog,
    Subscription,
    SubscriptionPayment,
)
from app.modules.billing.payos_client import verify_webhook_signature
from app.modules.billing.router import (
    post_payos_webhook,
    post_verify_subscription,
)
from app.modules.billing.schemas import PayOSVerifyRequest
from app.modules.users.models import User


@pytest.fixture()
def db_session():
    engine = create_engine('sqlite:///:memory:', future=True)
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def _user(db_session, *, is_admin: bool = False) -> User:
    user = User(
        full_name='Demo User',
        email=f'demo-{is_admin}@skinsunny.app',
        skin_concerns=[],
        is_admin=is_admin,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def _pending_subscription(
    db_session, user: User, *, order_code: str = '123456789'
) -> Subscription:
    sub = Subscription(
        user_id=user.id,
        plan_type='pro',
        price_vnd=69_000,
        billing_cycle='1month',
        status='pending_payment',
        started_at=datetime.now(timezone.utc),
        expires_at=None,
        auto_renew=False,
        payment_method=order_code,
        payos_payment_link_id='payos-link-id',
    )
    db_session.add(sub)
    db_session.commit()
    db_session.refresh(sub)
    return sub


def _signed_webhook_payload(order_code: str, amount: int = 69_000) -> dict:
    payload = {
        'data': {
            'orderCode': int(order_code),
            'amount': amount,
            'description': 'SkinSunny Pro 1month',
            'accountNumber': '123456',
            'reference': 'ABC',
            'transactionDateTime': '2026-05-15 12:00:00',
            'currency': 'VND',
            'paymentLinkId': 'payos-link-id',
            'code': '00',
            'desc': 'success',
            'counterAccountBankId': None,
            'status': 'PAID',
        }
    }
    signed = '&'.join(
        f'{k}={"" if v is None else v}'
        for k, v in sorted(payload['data'].items())
    )
    payload['sign'] = hmac.new(
        b'test-key', signed.encode(), hashlib.sha256
    ).hexdigest()
    return payload


class _JsonRequest:
    def __init__(self, payload: dict):
        self.payload = payload

    async def json(self) -> dict:
        return self.payload


def test_payos_webhook_signature_uses_all_sorted_data_fields(monkeypatch):
    monkeypatch.setattr(settings, 'payos_checksum_key', 'test-key')
    payload = _signed_webhook_payload('123456789')

    assert verify_webhook_signature(payload, payload['sign'])
    assert not verify_webhook_signature(payload, 'bad-signature')


def test_admin_gate_rejects_non_admin_and_accepts_admin(db_session):
    with pytest.raises(HTTPException) as exc:
        get_admin_user(_user(db_session, is_admin=False))
    assert exc.value.status_code == 403

    admin = _user(db_session, is_admin=True)
    assert get_admin_user(admin) is admin


def test_verify_endpoint_activates_paid_payment(monkeypatch, db_session):
    user = _user(db_session)
    sub = _pending_subscription(db_session, user)

    monkeypatch.setattr(
        'app.modules.billing.payos_client.get_payment_link_info',
        lambda payment_link_id: {'status': 'PAID', 'amount': 69_000},
    )

    result = post_verify_subscription(
        PayOSVerifyRequest(order_code=sub.payment_method), db_session, user
    )

    assert result['status'] == 'active'
    db_session.refresh(sub)
    assert sub.status == 'active'
    assert (
        db_session.query(SubscriptionPayment)
        .filter_by(transaction_ref=sub.payment_method)
        .count()
        == 1
    )
    assert (
        db_session.query(PayOSWebhookLog)
        .filter_by(order_code=sub.payment_method, processed=True)
        .count()
        == 1
    )


def test_verify_endpoint_returns_402_for_pending_payment(
    monkeypatch, db_session
):
    user = _user(db_session)
    sub = _pending_subscription(db_session, user)
    monkeypatch.setattr(
        'app.modules.billing.payos_client.get_payment_link_info',
        lambda payment_link_id: {'status': 'PENDING', 'amount': 69_000},
    )

    with pytest.raises(HTTPException) as exc:
        post_verify_subscription(
            PayOSVerifyRequest(order_code=sub.payment_method), db_session, user
        )

    assert exc.value.status_code == 402
    assert (
        db_session.query(PayOSWebhookLog)
        .filter_by(order_code=sub.payment_method)
        .count()
        == 0
    )


def test_payos_webhook_duplicate_delivery_is_idempotent(
    monkeypatch, db_session
):
    monkeypatch.setattr(settings, 'payos_checksum_key', 'test-key')
    user = _user(db_session)
    sub = _pending_subscription(db_session, user)
    payload = _signed_webhook_payload(sub.payment_method)

    first = asyncio.run(post_payos_webhook(_JsonRequest(payload), db_session))
    second = asyncio.run(post_payos_webhook(_JsonRequest(payload), db_session))

    assert first == {'success': True}
    assert second == {'success': True}
    db_session.refresh(sub)
    assert sub.status == 'active'
    assert (
        db_session.query(SubscriptionPayment)
        .filter_by(transaction_ref=sub.payment_method)
        .count()
        == 1
    )
