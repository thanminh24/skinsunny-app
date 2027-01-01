from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SubscriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    plan_type: str
    price_vnd: int
    billing_cycle: str
    status: str
    started_at: datetime
    expires_at: datetime | None = None
    days_remaining: int | None = None
    cancelled_at: datetime | None = None
    auto_renew: bool
    payment_method: str | None = None
    created_at: datetime
    updated_at: datetime


class SubscriptionPaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    amount_vnd: int
    currency: str
    payment_method: str | None = None
    payment_status: str
    paid_at: datetime | None = None
    transaction_ref: str | None = None
    created_at: datetime


class SubscriptionChangeRequest(BaseModel):
    plan_type: str
    billing_cycle: str = '1month'
    payment_method: str | None = None
    auto_renew: bool = True


class PayOSVerifyRequest(BaseModel):
    order_code: str
