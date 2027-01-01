"""Reconcile unpaid subscriptions when PayOS already confirms PAID.

Covers the gap where the PayOS webhook is dropped and the user never returns to
the app to trigger the /subscriptions/verify fallback. Also looks at recent
checkouts that a newer one replaced, since their payment page stays open. Intended to run on a
schedule via crontab (see docs/deployment-guide.md).

Prints one line per stuck subscription: ACTIVATED / STILL_PENDING / ERROR.
"""

from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import and_, or_

from app.core.db import SessionLocal
from app.modules.billing.models import Subscription
from app.modules.billing.payos_client import get_payment_link_info
from app.modules.billing.subscription_manager import (
    activate_subscription_from_payment,
)

# Give the webhook + return-URL fallback a window to activate normally before we intervene.
GRACE_PERIOD_MINUTES = 15
# Older replaced checkouts are not asked about again on every run.
REPLACED_CHECKOUT_DAYS = 7


def reconcile() -> None:
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        cutoff = now - timedelta(minutes=GRACE_PERIOD_MINUTES)
        oldest_replaced = now - timedelta(days=REPLACED_CHECKOUT_DAYS)
        stuck = (
            db.query(Subscription)
            .filter(
                or_(
                    Subscription.status == 'pending_payment',
                    and_(
                        Subscription.status == 'cancelled',
                        Subscription.expires_at.is_(None),
                        Subscription.started_at > oldest_replaced,
                    ),
                ),
                Subscription.started_at < cutoff,
                Subscription.payos_payment_link_id.isnot(None),
            )
            .all()
        )
        print(
            f'=== reconcile run {datetime.now(timezone.utc).isoformat()} — {len(stuck)} stuck subscription(s) ==='
        )

        for sub in stuck:
            info = get_payment_link_info(sub.payos_payment_link_id)
            if not info:
                print(
                    f'ERROR order={sub.payment_method} subscription={sub.id} user={sub.user_id} reason=payos_lookup_failed'
                )
                continue

            if info.get('status') != 'PAID':
                print(
                    f'STILL_PENDING order={sub.payment_method} subscription={sub.id} user={sub.user_id} payos_status={info.get("status")}'
                )
                continue

            amount_paid = info.get('amountPaid') or info.get('amount') or 0
            try:
                activate_subscription_from_payment(
                    db, sub.id, amount_paid, sub.payment_method or ''
                )
                print(
                    f'ACTIVATED order={sub.payment_method} subscription={sub.id} user={sub.user_id} amount_vnd={amount_paid}'
                )
            except ValueError as exc:
                print(
                    f'ERROR order={sub.payment_method} subscription={sub.id} user={sub.user_id} reason={exc}'
                )
    finally:
        db.close()


if __name__ == '__main__':
    reconcile()
