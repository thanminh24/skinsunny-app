from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.billing.models import Subscription, SubscriptionPayment
from app.modules.billing.subscription_manager import PLAN_PRICES
from app.modules.notifications.models import NotificationLog
from app.modules.notifications.service import create_notification
from app.modules.users.models import User

TRIAL_DAYS = 7
PLAN_DURATION_DAYS = {
    '1month': 30,
    '3month': 90,
    '6month': 180,
    '12month': 360,
}


def _utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return (
        value
        if value.tzinfo is not None
        else value.replace(tzinfo=timezone.utc)
    )


def _days_remaining(expires_at: datetime | None, now: datetime) -> int:
    expires = _utc(expires_at)
    if expires is None or expires <= now:
        return 0
    return max(0, math.ceil((expires - now).total_seconds() / 86400))


def _ensure_pro_expiry_notification(
    db: Session, user: User, now: datetime
) -> None:
    if user.plan_type != 'pro' or not (1 <= user.plan_days_remaining <= 7):
        return

    start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    existing = (
        db.query(NotificationLog)
        .filter(
            NotificationLog.user_id == user.id,
            NotificationLog.notification_type == 'subscription_expiry',
            NotificationLog.created_at >= start_of_day,
        )
        .first()
    )
    if existing:
        return

    create_notification(
        db,
        user.id,
        title='Gói Pro sắp hết hạn',
        message=f'Tài khoản của bạn sẽ hết hạn sau {user.plan_days_remaining} ngày.',
        notification_type='subscription_expiry',
        action_url='/subscription',
        metadata_json={
            'days_remaining': user.plan_days_remaining,
            'plan_type': 'pro',
        },
    )


def sync_user_plan_state(db: Session, user: User, commit: bool = False) -> User:
    # Admin plan is permanent — never override with subscription state
    if user.plan_type == 'admin':
        return user

    now = datetime.now(timezone.utc)
    active_subscription = (
        db.query(Subscription)
        .filter(
            Subscription.user_id == user.id,
            Subscription.status == 'active',
        )
        .order_by(Subscription.created_at.desc())
        .first()
    )
    changed = False

    if active_subscription:
        expires = _utc(active_subscription.expires_at)
        if expires and expires <= now:
            active_subscription.status = 'expired'
            db.add(active_subscription)
            active_subscription = None
            changed = True

    if active_subscription:
        started = _utc(active_subscription.started_at) or now
        expires = _utc(active_subscription.expires_at)
        remaining = _days_remaining(expires, now)
        if (
            user.plan_type != 'pro'
            or user.plan_started_at != started
            or user.plan_expires_at != expires
            or user.plan_days_remaining != remaining
        ):
            user.plan_type = 'pro'
            user.plan_started_at = started
            user.plan_expires_at = expires
            user.plan_days_remaining = remaining
            changed = True
    else:
        created_at = _utc(user.created_at) or now
        trial_start = (
            _utc(user.plan_started_at)
            if user.plan_type == 'trial' and user.plan_started_at
            else created_at
        )
        trial_expires = (
            _utc(user.plan_expires_at)
            if user.plan_type == 'trial' and user.plan_expires_at
            else trial_start + timedelta(days=TRIAL_DAYS)
        )
        remaining = _days_remaining(trial_expires, now)
        if (
            user.plan_type != 'trial'
            or user.plan_started_at != trial_start
            or user.plan_expires_at != trial_expires
            or user.plan_days_remaining != remaining
        ):
            user.plan_type = 'trial'
            user.plan_started_at = trial_start
            user.plan_expires_at = trial_expires
            user.plan_days_remaining = remaining
            changed = True

    _ensure_pro_expiry_notification(db, user, now)
    db.add(user)
    if commit or changed:
        db.commit()
        db.refresh(user)
    return user


def get_current_subscription(db: Session, user: User) -> Subscription | None:
    sync_user_plan_state(db, user, commit=True)
    return (
        db.query(Subscription)
        .filter(
            Subscription.user_id == user.id,
            Subscription.status == 'active',
        )
        .order_by(Subscription.created_at.desc())
        .first()
    )


def list_subscription_history(db: Session, user: User) -> list[Subscription]:
    sync_user_plan_state(db, user, commit=True)
    return (
        db.query(Subscription)
        .filter(Subscription.user_id == user.id)
        .order_by(Subscription.created_at.desc())
        .all()
    )


def list_subscription_payments(
    db: Session, user: User
) -> list[SubscriptionPayment]:
    sync_user_plan_state(db, user, commit=True)
    return (
        db.query(SubscriptionPayment)
        .filter(SubscriptionPayment.user_id == user.id)
        .order_by(SubscriptionPayment.created_at.desc())
        .all()
    )


def change_subscription(
    db: Session,
    user: User,
    plan_type: str,
    billing_cycle: str,
    payment_method: str | None,
    auto_renew: bool,
) -> Subscription:
    price = PLAN_PRICES.get((plan_type, billing_cycle))
    if price is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Unsupported plan or billing cycle',
        )
    if plan_type != 'pro':
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Only Pro subscriptions are supported',
        )

    active_subscriptions = (
        db.query(Subscription)
        .filter(
            Subscription.user_id == user.id,
            Subscription.status.in_(['active', 'pending_payment']),
        )
        .all()
    )
    now = datetime.now(timezone.utc)
    for item in active_subscriptions:
        item.status = 'cancelled'
        item.cancelled_at = now
        db.add(item)

    duration_days = PLAN_DURATION_DAYS.get(billing_cycle)
    if duration_days is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Unsupported billing cycle',
        )

    expires_at = now + timedelta(days=duration_days)
    subscription = Subscription(
        user_id=user.id,
        plan_type=plan_type,
        price_vnd=price,
        billing_cycle=billing_cycle,
        status='active',
        started_at=now,
        expires_at=expires_at,
        auto_renew=auto_renew,
        payment_method=payment_method,
    )
    user.plan_type = plan_type
    user.plan_started_at = now
    user.plan_expires_at = expires_at
    user.plan_days_remaining = duration_days
    db.add(subscription)
    db.add(user)
    db.flush()

    if price > 0:
        payment = SubscriptionPayment(
            subscription_id=subscription.id,
            user_id=user.id,
            amount_vnd=price,
            currency='VND',
            payment_method=payment_method,
            payment_status='paid',
            paid_at=now,
            transaction_ref=f'{plan_type}-{subscription.id[:8]}',
        )
        db.add(payment)

    create_notification(
        db,
        user.id,
        title='Subscription updated',
        message=f'Gói hiện tại của bạn là {plan_type} ({billing_cycle}).',
        notification_type='subscription',
        action_url='/subscription',
        metadata_json={'plan_type': plan_type, 'billing_cycle': billing_cycle},
    )
    db.commit()
    db.refresh(subscription)
    return subscription
