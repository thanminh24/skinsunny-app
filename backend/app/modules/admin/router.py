from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_admin_user
from app.modules.admin.metrics import build_status_report, build_ux_analytics
from app.modules.billing.models import Subscription, SubscriptionPayment
from app.modules.users.models import User

router = APIRouter(prefix='/admin', tags=['admin'])


@router.get('/ux-analytics')
def get_ux_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
) -> dict:
    return build_ux_analytics(db)


@router.get('/status-report')
def get_status_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
) -> dict:
    return build_status_report(db)


@router.get('/payments')
def get_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_admin_user),
) -> list[dict]:
    rows = (
        db.query(
            User.full_name,
            User.email,
            Subscription.plan_type,
            SubscriptionPayment.paid_at,
            SubscriptionPayment.transaction_ref,
        )
        .join(User, SubscriptionPayment.user_id == User.id)
        .join(
            Subscription,
            SubscriptionPayment.subscription_id == Subscription.id,
        )
        .order_by(SubscriptionPayment.paid_at.desc())
        .all()
    )
    return [
        {
            'full_name': r.full_name,
            'email': r.email,
            'plan_type': r.plan_type,
            'paid_at': r.paid_at.isoformat() if r.paid_at else None,
            'transaction_ref': r.transaction_ref,
        }
        for r in rows
    ]
