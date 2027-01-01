"""A PayOS payment starts the subscription once, and only when paid."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.db import SessionLocal
from app.database.init_db import init_db
from app.main import app
from app.modules.billing import payos_client, subscription_manager
from app.modules.billing.models import PayOSWebhookLog, Subscription
from scripts import reconcile_pending_payos_payments
from tests.test_user_data_removal import make_user

PRICE = 99000
WEBHOOK = '/api/v1/billing/webhooks/payos'
INITIATE = '/api/v1/billing/subscriptions/initiate'
CURRENT = '/api/v1/billing/subscriptions/current'
VERIFY = '/api/v1/billing/subscriptions/verify'


@pytest.fixture
def client(monkeypatch):
    init_db()
    monkeypatch.setattr(
        payos_client,
        'verify_webhook_signature',
        lambda body, sign: sign == 'ok',
    )
    return TestClient(app)


def add_order(
    status: str = 'pending_payment', user_id: str | None = None
) -> tuple[str, dict]:
    """Stores a subscription that waits for a payment."""
    headers: dict = {}
    if user_id is None:
        user_id, _, headers = make_user()
    order = str(uuid4().int)[:12]
    with SessionLocal() as db:
        db.add(
            Subscription(
                user_id=user_id,
                plan_type='pro',
                billing_cycle='1month',
                status=status,
                price_vnd=PRICE,
                started_at=datetime.now(timezone.utc),
                payment_method=order,
                payos_payment_link_id='link',
            )
        )
        db.commit()
    return order, headers


def end_plan(order: str) -> None:
    """Marks an order as a plan that had started before it was cancelled."""
    with SessionLocal() as db:
        sub = db.query(Subscription).filter_by(payment_method=order).one()
        sub.expires_at = datetime.now(timezone.utc) + timedelta(days=5)
        db.commit()


def message(order: str, **changes) -> dict:
    data = {'orderCode': int(order), 'code': '00', 'amount': PRICE, **changes}
    return {'signature': 'ok', 'data': data}


def state(order: str) -> tuple[str, list[bool]]:
    with SessionLocal() as db:
        sub = db.query(Subscription).filter_by(payment_method=order).one()
        logs = db.query(PayOSWebhookLog).filter_by(order_code=order).all()
        return sub.status, [log.processed for log in logs]


def test_paid_message_starts_the_subscription_once(client):
    order, _ = add_order()
    for _ in range(2):
        response = client.post(WEBHOOK, json=message(order))
        assert response.json() == {'success': True}
    assert state(order) == ('active', [True])


@pytest.mark.parametrize(
    'changes', [{'code': '01'}, {'status': 'CANCELLED'}, {'amount': 1}]
)
def test_unpaid_or_short_payment_starts_nothing(client, changes):
    order, _ = add_order()
    response = client.post(WEBHOOK, json=message(order, **changes))
    assert response.status_code == 200
    assert state(order) == ('pending_payment', [])


def test_unsigned_message_is_refused(client):
    order, _ = add_order()
    body = {**message(order), 'signature': 'bad'}
    assert client.post(WEBHOOK, json=body).status_code == 400
    assert state(order) == ('pending_payment', [])


def test_message_for_an_unknown_order_is_recorded(client):
    order = str(uuid4().int)[:12]
    assert client.post(WEBHOOK, json=message(order)).status_code == 200
    with SessionLocal() as db:
        log = db.query(PayOSWebhookLog).filter_by(order_code=order).one()
        assert log.processed is True


@pytest.mark.parametrize(
    ('info', 'code', 'status'),
    [
        ({'status': 'PAID', 'amount': PRICE}, 200, 'active'),
        ({'status': 'PAID', 'amount': 1}, 400, 'pending_payment'),
        ({'status': 'PENDING'}, 402, 'pending_payment'),
        (None, 502, 'pending_payment'),
    ],
)
def test_return_from_payment(client, monkeypatch, info, code, status):
    order, headers = add_order()
    monkeypatch.setattr(
        payos_client, 'get_payment_link_info', lambda link: info
    )
    body = {'order_code': order}
    response = client.post(VERIFY, headers=headers, json=body)
    assert response.status_code == code
    assert state(order)[0] == status


def test_return_from_payment_checks_the_order(client, monkeypatch):
    order, headers = add_order('active')
    body = {'order_code': order}
    again = client.post(VERIFY, headers=headers, json=body)
    assert again.json()['message'] == 'Subscription already active'
    _, _, other = make_user()
    assert client.post(VERIFY, headers=other, json=body).status_code == 404
    order, headers = add_order('cancelled')
    end_plan(order)
    body = {'order_code': order}
    assert client.post(VERIFY, headers=headers, json=body).status_code == 400


def test_paying_a_replaced_checkout_still_gives_the_plan(client, monkeypatch):
    monkeypatch.setattr(
        subscription_manager,
        'create_payment_link',
        lambda **_: ('https://pay.example.com', 'link'),
    )
    first, headers = add_order()
    body = {'plan_type': 'pro', 'billing_cycle': '1month'}
    second = client.post(INITIATE, headers=headers, json=body).json()
    assert state(first) == ('cancelled', [])
    client.post(WEBHOOK, json=message(first))
    assert state(first) == ('active', [True])
    assert state(second['order_code'])[0] == 'pending_payment'


def test_late_message_does_not_restart_an_ended_plan(client):
    order, _ = add_order('cancelled')
    end_plan(order)
    client.post(WEBHOOK, json=message(order))
    assert state(order)[0] == 'cancelled'


def test_early_renewal_keeps_the_days_left(client):
    order, headers = add_order()
    client.post(WEBHOOK, json=message(order))
    with SessionLocal() as db:
        sub = db.query(Subscription).filter_by(payment_method=order).one()
        user_id = sub.user_id
        sub.expires_at = datetime.now(timezone.utc) + timedelta(days=200)
        db.commit()
    renewal = add_order(user_id=user_id)[0]
    client.post(WEBHOOK, json=message(renewal))
    current = client.get(CURRENT, headers=headers).json()
    assert current['days_remaining'] == 230


def test_renewal_after_the_end_starts_today(client):
    order, headers = add_order()
    client.post(WEBHOOK, json=message(order))
    with SessionLocal() as db:
        sub = db.query(Subscription).filter_by(payment_method=order).one()
        user_id = sub.user_id
        sub.expires_at = datetime.now(timezone.utc) - timedelta(days=3)
        db.commit()
    renewal = add_order(user_id=user_id)[0]
    client.post(WEBHOOK, json=message(renewal))
    current = client.get(CURRENT, headers=headers).json()
    assert current['days_remaining'] == 30


def test_repair_finds_a_paid_checkout_that_was_replaced(client, monkeypatch):
    order, _ = add_order('cancelled')
    monkeypatch.setattr(
        reconcile_pending_payos_payments,
        'get_payment_link_info',
        lambda link: {'status': 'PAID', 'amountPaid': PRICE},
    )
    monkeypatch.setattr(
        reconcile_pending_payos_payments, 'GRACE_PERIOD_MINUTES', 0
    )
    reconcile_pending_payos_payments.reconcile()
    assert state(order)[0] == 'active'
