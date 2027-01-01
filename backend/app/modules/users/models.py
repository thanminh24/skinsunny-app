from __future__ import annotations

from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class User(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'users'

    full_name: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)

    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(32), nullable=True)

    skin_type: Mapped[str | None] = mapped_column(
        String(32), nullable=True, index=True
    )
    skin_types: Mapped[list[str]] = mapped_column(
        JSON, default=list, server_default='[]'
    )
    skin_concerns: Mapped[list[str]] = mapped_column(JSON, default=list)
    skin_sensitivity: Mapped[str | None] = mapped_column(
        String(20), default='medium'
    )
    skincare_experience: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )

    plan_type: Mapped[str] = mapped_column(String(32), default='trial')
    plan_started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    plan_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    plan_days_remaining: Mapped[int] = mapped_column(Integer, default=7)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_admin: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default='false'
    )
    is_email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)

    @property
    def must_choose_subscription(self) -> bool:
        if self.plan_type == 'admin':
            return False
        return self.plan_days_remaining <= 0

    @property
    def subscription_notice(self) -> str | None:
        if self.plan_type == 'admin':
            return None
        if self.plan_type == 'trial':
            if self.plan_days_remaining > 0:
                return f'Tai khoan trial cua ban con {self.plan_days_remaining} ngay trai nghiem.'
            return (
                'Goi trial da het han. Vui long nang cap de tiep tuc su dung.'
            )
        if self.plan_type == 'pro' and 1 <= self.plan_days_remaining <= 7:
            return f'Tai khoan cua ban se het han sau {self.plan_days_remaining} ngay.'
        return None
