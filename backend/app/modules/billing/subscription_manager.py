from __future__ import annotations

import hashlib as _hashlib
import logging
import time as _time
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.billing.models import Subscription, SubscriptionPayment
from app.modules.billing.payos_client import create_payment_link
from app.modules.users.models import User

logger = logging.getLogger(__name__)

PLAN_PRICES = {
    ('pro', '1month'): 69_000,
    ('pro', '3month'): 169_000,
    ('pro', '6month'): 329_000,
    ('pro', '12month'): 599_000,
}

PLAN_DURATION_DAYS = {
    ('pro', '1month'): 30,
    ('pro', '3month'): 90,
    ('pro', '6month'): 180,
    ('pro', '12month'): 360,
}


def create_pending_subscription(
    db: Session, user_id: str, plan_type: str, billing_cycle: str = '1month'
) -> tuple[Subscription, str | None]:
    """Create a pending subscription with a unique order_code."""
    price = PLAN_PRICES.get((plan_type, billing_cycle))
    if price is None:
        raise ValueError(f'Unsupported plan: {plan_type}/{billing_cycle}')
    if plan_type != 'pro':
        raise ValueError('Only Pro subscriptions are supported')

    # Cancel any existing pending subscriptions for this user
    existing_pending = (
        db.query(Subscription)
        .filter(
            Subscription.user_id == user_id,
            Subscription.status == 'pending_payment',
        )
        .all()
    )
    for sub in existing_pending:
        sub.status = 'cancelled'
        db.add(sub)

    # Generate unique order_code with collision retry
    max_retries = 3
    numeric_code = 0
    for attempt in range(max_retries):
        if attempt > 0:
            _time.sleep(0.1)
        candidate = f'SS{datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")}{uuid.uuid4().hex[:8].upper()}'
        numeric_code = (
            int(_hashlib.md5(candidate.encode()).hexdigest()[:8], 16)
            % 10_000_000_000
        )
        existing = (
            db.query(Subscription)
            .filter(Subscription.payment_method == str(numeric_code))
            .first()
        )
        if not existing:
            break
    else:
        raise RuntimeError('Could not generate unique order code after retries')

    subscription = Subscription(
        user_id=user_id,
        plan_type=plan_type,
        price_vnd=price,
        billing_cycle=billing_cycle,
        status='pending_payment',
        started_at=datetime.now(timezone.utc),
        expires_at=None,
        auto_renew=False,
        payment_method=str(numeric_code),
    )
    db.add(subscription)
    db.flush()

    checkout_url = None
    if price > 0:
        result = create_payment_link(
            order_code=numeric_code,
            amount=price,
            description=f'SkinSunny Pro {billing_cycle}',
            return_url=settings.payos_return_url,
            cancel_url=settings.payos_cancel_url,
        )
        if result:
            checkout_url, payment_link_id = result
            subscription.payos_payment_link_id = payment_link_id
        else:
            db.rollback()
            raise RuntimeError('Could not create PayOS checkout link')

    db.commit()
    db.refresh(subscription)
    return subscription, checkout_url


def _paid_until(active: list[Subscription], now: datetime) -> datetime:
    """Returns when the time already paid for ends, or now if none is left."""
    ends = [now]
    for item in active:
        if item.expires_at is None:
            continue
        end = item.expires_at
        ends.append(end if end.tzinfo else end.replace(tzinfo=timezone.utc))
    return max(ends)


def activate_subscription_from_payment(
    db: Session, subscription_id: str, amount: int, transaction_ref: str
) -> Subscription:
    """Activate a subscription after payment confirmation.

    Days left on the current plan are added to the new one.
    """
    subscription = (
        db.query(Subscription)
        .filter(Subscription.id == subscription_id)
        .with_for_update()
        .first()
    )
    if not subscription:
        raise ValueError(f'Subscription not found: {subscription_id}')

    if subscription.status == 'active':
        return subscription

    if not subscription.awaits_payment:
        raise ValueError(
            f'Subscription does not wait for payment: {subscription.status}'
        )

    if amount < subscription.price_vnd:
        raise ValueError(f'Underpayment: {amount} < {subscription.price_vnd}')

    user = db.get(User, subscription.user_id, with_for_update=True)
    active_subscriptions = (
        db.query(Subscription)
        .filter(
            Subscription.user_id == subscription.user_id,
            Subscription.status == 'active',
            Subscription.id != subscription.id,
        )
        .all()
    )
    now = datetime.now(timezone.utc)
    paid_until = _paid_until(active_subscriptions, now)
    for item in active_subscriptions:
        item.status = 'cancelled'
        item.cancelled_at = now
        db.add(item)

    subscription.status = 'active'
    subscription.cancelled_at = None
    subscription.started_at = now
    duration_days = PLAN_DURATION_DAYS.get(
        (subscription.plan_type, subscription.billing_cycle)
    )
    if duration_days is None:
        raise ValueError(
            f'Unsupported billing cycle: {subscription.billing_cycle}'
        )
    subscription.expires_at = paid_until + timedelta(days=duration_days)

    if user:
        user.plan_type = subscription.plan_type
        user.plan_started_at = subscription.started_at
        user.plan_expires_at = subscription.expires_at
        user.plan_days_remaining = subscription.days_remaining
        db.add(user)

    payment_record = SubscriptionPayment(
        subscription_id=subscription.id,
        user_id=subscription.user_id,
        amount_vnd=amount,
        currency='VND',
        payment_method='payos',
        payment_status='paid',
        paid_at=datetime.now(timezone.utc),
        transaction_ref=transaction_ref,
    )
    db.add(payment_record)
    db.add(subscription)
    db.commit()
    db.refresh(subscription)
    return subscription


def cancel_subscription(db: Session, subscription_id: str) -> Subscription:
    subscription = (
        db.query(Subscription)
        .filter(Subscription.id == subscription_id)
        .first()
    )
    if not subscription:
        raise ValueError(f'Subscription not found: {subscription_id}')

    subscription.status = 'cancelled'
    subscription.cancelled_at = datetime.now(timezone.utc)
    db.add(subscription)
    db.commit()
    db.refresh(subscription)
    return subscription
