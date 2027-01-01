from __future__ import annotations

import math
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base, TimestampMixin, UUIDMixin


class Subscription(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'subscriptions'
    __table_args__ = (
        # Partial unique index: prevents two non-null order codes from colliding.
        # NULLs (free/manual subscriptions) are excluded — PostgreSQL treats each
        # NULL as distinct so no constraint needed there.
        Index(
            'uq_subscriptions_payment_method_nonnull',
            'payment_method',
            unique=True,
            postgresql_where=text(
                "payment_method IS NOT NULL AND status IN ('pending_payment', 'active')"
            ),
        ),
    )

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    plan_type: Mapped[str] = mapped_column(String(32), index=True)
    price_vnd: Mapped[int] = mapped_column(Integer, default=0)
    billing_cycle: Mapped[str] = mapped_column(String(16), default='1month')
    status: Mapped[str] = mapped_column(
        String(16), default='active', index=True
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )
    cancelled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    auto_renew: Mapped[bool] = mapped_column(Boolean, default=True)
    payment_method: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )
    payos_payment_link_id: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )

    @property
    def awaits_payment(self) -> bool:
        """Whether a payment for this order may still start the plan.

        Opening a newer checkout cancels the older one, but its payment page
        stays open and can be paid. An end date means the plan has started.
        """
        return self.status == 'pending_payment' or (
            self.status == 'cancelled' and self.expires_at is None
        )

    @property
    def days_remaining(self) -> int | None:
        if not self.expires_at:
            return None
        expires_at = (
            self.expires_at
            if self.expires_at.tzinfo
            else self.expires_at.replace(tzinfo=timezone.utc)
        )
        if expires_at <= datetime.now(timezone.utc):
            return 0
        return max(
            0,
            math.ceil(
                (expires_at - datetime.now(timezone.utc)).total_seconds()
                / 86400
            ),
        )


class SubscriptionPayment(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'subscription_payments'

    subscription_id: Mapped[str] = mapped_column(
        ForeignKey('subscriptions.id', ondelete='CASCADE'), index=True
    )
    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    amount_vnd: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(8), default='VND')
    payment_method: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )
    payment_status: Mapped[str] = mapped_column(String(32), default='paid')
    paid_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )
    transaction_ref: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )


class PayOSWebhookLog(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'payos_webhook_log'

    order_code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    amount: Mapped[int] = mapped_column(Integer)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    processed: Mapped[bool] = mapped_column(Boolean, default=False)
