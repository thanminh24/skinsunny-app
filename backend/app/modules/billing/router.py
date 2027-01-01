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


@router.post('/webhooks/payos')
async def post_payos_webhook(
    request: Request, db: Session = Depends(get_db)
) -> dict:
    from app.modules.billing.payos_client import verify_webhook_signature

    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail='Invalid JSON body')

    signature = body.get('sign', '')
    if not verify_webhook_signature(body, signature):
        logger.warning('PayOS webhook rejected: invalid signature')
        raise HTTPException(status_code=400, detail='Invalid signature')

    data = body.get('data', {})
    order_code = str(data.get('orderCode', ''))
    status_payment = data.get('status')
    payment_code = str(data.get('code', ''))
    amount = data.get('amount', 0)

    # Require BOTH paid status AND success code to activate
    if status_payment != 'PAID' or payment_code != '00':
        return {'success': True}

    try:
        log = PayOSWebhookLog(
            order_code=order_code,
            amount=amount,
            received_at=datetime.now(timezone.utc),
            processed=False,
        )
        db.add(log)
        db.flush()
    except IntegrityError:
        db.rollback()
        logger.info(
            'PayOS webhook: duplicate delivery for orderCode=%s; ignoring',
            order_code,
        )
        return {'success': True}

    try:
        sub = (
            db.query(Subscription)
            .filter(Subscription.payment_method == order_code)
            .first()
        )
        if not sub:
            logger.warning(
                'PayOS webhook: no subscription found for orderCode=%s',
                order_code,
            )
            log.processed = True
            db.add(log)
            db.commit()
            return {'success': True}
        if sub.status != 'pending_payment':
            logger.info(
                'PayOS webhook: subscription %s already %s; ignoring',
                sub.id,
                sub.status,
            )
            log.processed = True
            db.add(log)
            db.commit()
            return {'success': True}

        from app.modules.billing.subscription_manager import (
            activate_subscription_from_payment,
        )

        activate_subscription_from_payment(db, sub.id, amount, order_code)
        log.processed = True
        db.add(log)
        db.commit()
        logger.info(
            'PayOS webhook: activated subscription %s for orderCode=%s',
            sub.id,
            order_code,
        )
    except ValueError as exc:
        db.rollback()
        logger.warning(
            'PayOS webhook: activation rejected for orderCode=%s: %s',
            order_code,
            exc,
        )
    except Exception:
        db.rollback()
        logger.exception(
            'PayOS webhook: infra error for orderCode=%s', order_code
        )
        raise

    return {'success': True}


@router.post('/subscriptions/verify')
def post_verify_subscription(
    payload: PayOSVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Verify PayOS payment and activate subscription after checkout return."""
    from app.modules.billing.payos_client import get_payment_link_info
    from app.modules.billing.subscription_manager import (
        activate_subscription_from_payment,
    )

    order_code = str(payload.order_code)
    sub = (
        db.query(Subscription)
        .filter(
            Subscription.payment_method == order_code,
            Subscription.user_id == current_user.id,
        )
        .first()
    )
    if not sub:
        raise HTTPException(
            status_code=404, detail='Subscription not found for this order'
        )

    if sub.status == 'active':
        return {
            'success': True,
            'status': 'active',
            'message': 'Subscription already active',
        }

    if sub.status != 'pending_payment':
        raise HTTPException(
            status_code=400,
            detail=f'Subscription in unexpected state: {sub.status}',
        )

    payment_link_id = sub.payos_payment_link_id
    if not payment_link_id:
        raise HTTPException(
            status_code=400, detail='No payment link ID stored; cannot verify'
        )

    info = get_payment_link_info(payment_link_id)
    if not info:
        raise HTTPException(
            status_code=502, detail='Could not reach PayOS to verify payment'
        )

    payos_status = info.get('status')
    payos_amount = info.get('amount') or info.get('amountPaid') or 0

    if payos_status != 'PAID':
        raise HTTPException(
            status_code=402,
            detail=f'Payment not confirmed. PayOS status: {payos_status}',
        )

    subscription_id = sub.id
    try:
        log = PayOSWebhookLog(
            order_code=order_code,
            amount=payos_amount,
            received_at=datetime.now(timezone.utc),
            processed=False,
        )
        db.add(log)
        db.flush()
    except IntegrityError:
        db.rollback()
        db.expire_all()
        sub = (
            db.query(Subscription)
            .filter(Subscription.id == subscription_id)
            .first()
        )
        if sub and sub.status == 'active':
            return {
                'success': True,
                'status': 'active',
                'message': 'Subscription already active',
            }
        raise HTTPException(
            status_code=402, detail='Payment is still being processed'
        )

    log.processed = True
    db.add(log)

    try:
        activate_subscription_from_payment(db, sub.id, payos_amount, order_code)
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc))

    return {
        'success': True,
        'status': 'active',
        'message': 'Subscription activated',
    }
