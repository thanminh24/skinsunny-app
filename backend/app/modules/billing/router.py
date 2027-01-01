from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_admin_user, get_current_user
from app.modules.billing.models import PayOSWebhookLog, Subscription
from app.modules.billing.schemas import (
    PayOSVerifyRequest,
    SubscriptionChangeRequest,
    SubscriptionPaymentResponse,
    SubscriptionResponse,
)
from app.modules.billing.service import (
    change_subscription,
    get_current_subscription,
    list_subscription_history,
    list_subscription_payments,
)
from app.modules.billing.subscription_manager import create_pending_subscription
from app.modules.users.models import User

PAYOS_PAID_CODE = '00'

router = APIRouter(prefix='/billing', tags=['billing'])
logger = logging.getLogger(__name__)


@router.get(
    '/subscriptions/current', response_model=SubscriptionResponse | None
)
def get_active_subscription(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SubscriptionResponse | None:
    return get_current_subscription(db, current_user)


@router.get('/subscriptions/history', response_model=list[SubscriptionResponse])
def get_subscription_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SubscriptionResponse]:
    return list_subscription_history(db, current_user)


@router.get(
    '/subscriptions/payments', response_model=list[SubscriptionPaymentResponse]
)
def get_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SubscriptionPaymentResponse]:
    return list_subscription_payments(db, current_user)


@router.post('/subscriptions/change', response_model=SubscriptionResponse)
def post_change_subscription(
    payload: SubscriptionChangeRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(get_admin_user),
) -> SubscriptionResponse:
    return change_subscription(
        db,
        admin_user,
        plan_type=payload.plan_type,
        billing_cycle=payload.billing_cycle,
        payment_method=payload.payment_method,
        auto_renew=payload.auto_renew,
    )


@router.post('/subscriptions/initiate')
def post_initiate_subscription(
    payload: SubscriptionChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Initiate a pending subscription and return a PayOS checkout URL."""
    try:
        subscription, checkout_url = create_pending_subscription(
            db, current_user.id, payload.plan_type, payload.billing_cycle
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        )
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail='Order code conflict; please retry',
        )
    return {
        'subscription_id': subscription.id,
        'order_code': subscription.payment_method,
        'amount_vnd': subscription.price_vnd,
        'checkout_url': checkout_url,
        'status': subscription.status,
    }


@router.post('/subscriptions/instant-pro')
def post_instant_pro(
    db: Session = Depends(get_db),
    admin_user: User = Depends(get_admin_user),
) -> dict:
    """Instantly grant Pro status for admin support operations."""
    change_subscription(
        db,
        admin_user,
        plan_type='pro',
        billing_cycle='1month',
        payment_method=None,
        auto_renew=False,
    )
    return {'success': True, 'plan_type': 'pro'}


def _log_payment(
    db: Session, order_code: str, amount: int
) -> PayOSWebhookLog | None:
    """Records a payment message; None when this order is already recorded.

    The order number is unique in the table, so only one of two messages
    that arrive together can go on.
    """
    log = PayOSWebhookLog(
        order_code=order_code,
        amount=amount,
        received_at=datetime.now(timezone.utc),
        processed=False,
    )
    try:
        db.add(log)
        db.flush()
    except IntegrityError:
        db.rollback()
        return None
    return log


def _activate_order(db: Session, order_code: str, amount: int) -> None:
    """Starts the subscription that waits for this payment, if any."""
    from app.modules.billing.subscription_manager import (
        activate_subscription_from_payment,
    )

    sub = (
        db.query(Subscription)
        .filter(Subscription.payment_method == order_code)
        .first()
    )
    if not sub:
        logger.warning(
            'PayOS webhook: no subscription found for orderCode=%s', order_code
        )
        return
    if sub.status != 'pending_payment':
        logger.info(
            'PayOS webhook: subscription %s already %s; ignoring',
            sub.id,
            sub.status,
        )
        return
    activate_subscription_from_payment(db, sub.id, amount, order_code)
    logger.info('PayOS webhook: activated orderCode=%s', order_code)


async def _signed_body(request: Request) -> dict:
    """Returns the message body; refuses one that PayOS did not sign."""
    from app.modules.billing.payos_client import verify_webhook_signature

    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail='Invalid JSON body')
    signature = body.get('signature') or body.get('sign', '')
    if not verify_webhook_signature(body, signature):
        logger.warning('PayOS webhook rejected: invalid signature')
        raise HTTPException(status_code=400, detail='Invalid signature')
    return body


@router.post('/webhooks/payos')
async def post_payos_webhook(
    request: Request, db: Session = Depends(get_db)
) -> dict:
    """Handles a payment message; each order is handled once."""
    data = (await _signed_body(request)).get('data', {})
    order_code = str(data.get('orderCode', ''))
    was_paid = data.get('status', 'PAID') == 'PAID'
    if str(data.get('code', '')) != PAYOS_PAID_CODE or not was_paid:
        return {'success': True}
    amount = data.get('amount', 0)
    log = _log_payment(db, order_code, amount)
    if log is None:
        logger.info('PayOS webhook: repeated orderCode=%s', order_code)
        return {'success': True}
    try:
        _activate_order(db, order_code, amount)
        log.processed = True
        db.add(log)
        db.commit()
    except ValueError as exc:
        db.rollback()
        logger.warning(
            'PayOS webhook: activation rejected for orderCode=%s: %s',
            order_code,
            exc,
        )
    except Exception:
        db.rollback()
        logger.exception('PayOS webhook: failure for orderCode=%s', order_code)
        raise
    return {'success': True}


def _active_answer(message: str) -> dict:
    return {'success': True, 'status': 'active', 'message': message}


def _order_subscription(
    db: Session, user: User, order_code: str
) -> Subscription:
    """Finds the user's subscription for an order, paid or waiting."""
    sub = (
        db.query(Subscription)
        .filter(
            Subscription.payment_method == order_code,
            Subscription.user_id == user.id,
        )
        .first()
    )
    if not sub:
        raise HTTPException(
            status_code=404, detail='Subscription not found for this order'
        )
    if sub.status not in ('active', 'pending_payment'):
        raise HTTPException(
            status_code=400,
            detail=f'Subscription in unexpected state: {sub.status}',
        )
    return sub


def _paid_amount(sub: Subscription) -> int:
    """Asks PayOS what was paid; refuses anything that is not paid."""
    from app.modules.billing.payos_client import get_payment_link_info

    if not sub.payos_payment_link_id:
        raise HTTPException(
            status_code=400, detail='No payment link ID stored; cannot verify'
        )
    info = get_payment_link_info(sub.payos_payment_link_id)
    if not info:
        raise HTTPException(
            status_code=502, detail='Could not reach PayOS to verify payment'
        )
    if info.get('status') != 'PAID':
        raise HTTPException(
            status_code=402,
            detail=f'Payment not confirmed. PayOS status: {info.get("status")}',
        )
    return info.get('amount') or info.get('amountPaid') or 0


@router.post('/subscriptions/verify')
def post_verify_subscription(
    payload: PayOSVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Verify PayOS payment and activate subscription after checkout return."""
    from app.modules.billing.subscription_manager import (
        activate_subscription_from_payment,
    )

    order_code = str(payload.order_code)
    sub = _order_subscription(db, current_user, order_code)
    if sub.status == 'active':
        return _active_answer('Subscription already active')
    subscription_id = sub.id
    amount = _paid_amount(sub)
    log = _log_payment(db, order_code, amount)
    if log is None:
        db.expire_all()
        sub = db.get(Subscription, subscription_id)
        if sub and sub.status == 'active':
            return _active_answer('Subscription already active')
        raise HTTPException(
            status_code=402, detail='Payment is still being processed'
        )
    log.processed = True
    try:
        activate_subscription_from_payment(
            db, subscription_id, amount, order_code
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc))
    return _active_answer('Subscription activated')
