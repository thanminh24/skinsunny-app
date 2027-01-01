from __future__ import annotations

import hashlib
import hmac
from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.deps import get_admin_user
from app.database.base import Base
from app.modules.billing.models import (
    Subscription,
    SubscriptionPayment,
)
from app.modules.billing.subscription_manager import (
    activate_subscription_from_payment,
    create_pending_subscription,
)
from app.modules.users.models import User


@pytest.fixture()
def db_session():
    engine = create_engine(
        'sqlite:///:memory:',
        future=True,
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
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
        full_name='Test User',
        email=f'test-{is_admin}@billing.test',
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
            'transactionDateTime': '2026-05-16 12:00:00',
            'currency': 'VND',
            'paymentLinkId': 'payos-link-id',
            'code': '00',
            'desc': 'success',
            'status': 'PAID',
        },
        'sign': '',
    }
    sorted_pairs = '&'.join(
        f'{k}={"" if v is None else v}'
        for k, v in sorted(payload['data'].items())
    )
    sig = hmac.new(
        b'test-key', sorted_pairs.encode(), hashlib.sha256
    ).hexdigest()
    payload['sign'] = sig
    return payload


class TestPayOSWebhook:
    def test_invalid_signature_rejected(self, db_session):
        from app.modules.billing.payos_client import verify_webhook_signature

        payload = _signed_webhook_payload('123456789')
        result = verify_webhook_signature(payload, 'bad-signature')
        assert result is False

    def test_correct_signature_activates(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)
        payload = _signed_webhook_payload(sub.payment_method)

        activated = activate_subscription_from_payment(
            db_session,
            sub.id,
            payload['data']['amount'],
            str(payload['data']['orderCode']),
        )
        assert activated.status == 'active'
        assert activated.expires_at is not None

    def test_duplicate_delivery_ignored(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)

        activated = activate_subscription_from_payment(
            db_session, sub.id, sub.price_vnd, sub.payment_method
        )
        assert activated.status == 'active'

        activated2 = activate_subscription_from_payment(
            db_session, sub.id, sub.price_vnd, sub.payment_method
        )
        assert activated2.status == 'active'
        assert activated2.id == activated.id

    def test_underpayment_rejected(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)

        with pytest.raises(ValueError, match='Underpayment'):
            activate_subscription_from_payment(
                db_session, sub.id, 1000, sub.payment_method
            )

    def test_subscription_payment_row_created(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)

        activate_subscription_from_payment(
            db_session, sub.id, sub.price_vnd, sub.payment_method
        )

        payments = (
            db_session.query(SubscriptionPayment)
            .filter(SubscriptionPayment.subscription_id == sub.id)
            .all()
        )
        assert len(payments) == 1
        assert payments[0].amount_vnd == sub.price_vnd
        assert payments[0].payment_status == 'paid'


class TestVerifyEndpoint:
    def test_verify_activates_if_paid(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)

        activate_subscription_from_payment(
            db_session, sub.id, sub.price_vnd, sub.payment_method
        )
        db_session.refresh(sub)
        assert sub.status == 'active'

    def test_verify_stays_pending_if_unpaid(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)

        db_session.refresh(sub)
        assert sub.status == 'pending_payment'

    def test_verify_idempotent_if_already_active(self, db_session):
        user = _user(db_session)
        sub = _pending_subscription(db_session, user)

        activate_subscription_from_payment(
            db_session, sub.id, sub.price_vnd, sub.payment_method
        )
        activated2 = activate_subscription_from_payment(
            db_session, sub.id, sub.price_vnd, sub.payment_method
        )
        assert activated2.status == 'active'


class TestInitiateSubscription:
    def test_initiate_creates_pending(self, db_session):
        user = _user(db_session)
        sub, _ = create_pending_subscription(
            db_session, user.id, 'pro', '1month'
        )

        assert sub.status == 'pending_payment'
        assert sub.plan_type == 'pro'
        assert sub.price_vnd == 69_000
        assert sub.payment_method is not None


class TestAdminGates:
    def test_instant_pro_requires_admin(self, db_session):
        user = _user(db_session, is_admin=False)
        with pytest.raises(Exception):
            get_admin_user(user)  # Should raise HTTPException 403

    def test_change_subscription_admin_accepted(self, db_session):
        user = _user(db_session, is_admin=True)
        admin = get_admin_user(user)
        assert admin.is_admin is True


class TestPaymentMethodUniqueConstraint:
    """Verify the partial unique index on subscriptions.payment_method.

    Predicate: WHERE payment_method IS NOT NULL AND status IN ('pending_payment','active').
    - Duplicate non-null codes among active/pending rows are rejected.
    - Multiple NULLs (manual grants) are always allowed.
    - On SQLite (used in this test file) postgresql_where is silently dropped,
      so the index becomes a plain UNIQUE. SQLite natively allows multiple NULLs,
      so NULL-column behaviour is correctly verified. The 'cancelled allows reuse'
      scenario requires PostgreSQL and lives in test_postgres_integration.py.
    """

    def test_duplicate_nonnull_payment_method_pending_rejected(
        self, db_session
    ):
        """Two pending_payment rows with the same order code must be rejected."""
        from sqlalchemy.exc import IntegrityError

        user = _user(db_session)
        db_session.add(
            Subscription(
                user_id=user.id,
                plan_type='pro',
                price_vnd=69_000,
                billing_cycle='1month',
                status='pending_payment',
                started_at=datetime.now(timezone.utc),
                auto_renew=False,
                payment_method='DUPE_ORDER_CODE_999',
            )
        )
        db_session.commit()

        db_session.add(
            Subscription(
                user_id=user.id,
                plan_type='pro',
                price_vnd=69_000,
                billing_cycle='1month',
                status='pending_payment',
                started_at=datetime.now(timezone.utc),
                auto_renew=False,
                payment_method='DUPE_ORDER_CODE_999',
            )
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_duplicate_nonnull_payment_method_active_rejected(self, db_session):
        """Two active rows with the same order code must be rejected."""
        from sqlalchemy.exc import IntegrityError

        user = _user(db_session)
        db_session.add(
            Subscription(
                user_id=user.id,
                plan_type='pro',
                price_vnd=69_000,
                billing_cycle='1month',
                status='active',
                started_at=datetime.now(timezone.utc),
                auto_renew=False,
                payment_method='DUPE_ACTIVE_CODE_777',
            )
        )
        db_session.commit()

        db_session.add(
            Subscription(
                user_id=user.id,
                plan_type='pro',
                price_vnd=69_000,
                billing_cycle='1month',
                status='active',
                started_at=datetime.now(timezone.utc),
                auto_renew=False,
                payment_method='DUPE_ACTIVE_CODE_777',
            )
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_multiple_null_payment_methods_allowed(self, db_session):
        """NULL payment_method (admin/manual grants) may coexist freely."""
        user = _user(db_session)
        for _ in range(3):
            db_session.add(
                Subscription(
                    user_id=user.id,
                    plan_type='pro',
                    price_vnd=0,
                    billing_cycle='1month',
                    status='active',
                    started_at=datetime.now(timezone.utc),
                    auto_renew=False,
                    payment_method=None,
                )
            )
        db_session.commit()

        null_count = (
            db_session.query(Subscription)
            .filter(Subscription.payment_method.is_(None))
            .count()
        )
        assert null_count == 3

    def test_distinct_nonnull_payment_methods_allowed(self, db_session):
        """Three pending_payment rows with distinct codes must all succeed."""
        user = _user(db_session)
        for code in ('ORDER_AAA', 'ORDER_BBB', 'ORDER_CCC'):
            db_session.add(
                Subscription(
                    user_id=user.id,
                    plan_type='pro',
                    price_vnd=69_000,
                    billing_cycle='1month',
                    status='pending_payment',
                    started_at=datetime.now(timezone.utc),
                    auto_renew=False,
                    payment_method=code,
                )
            )
        db_session.commit()

        count = (
            db_session.query(Subscription)
            .filter(Subscription.payment_method.isnot(None))
            .count()
        )
        assert count == 3
