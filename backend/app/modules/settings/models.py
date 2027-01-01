from __future__ import annotations

from datetime import datetime, time

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Time
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class UserPreference(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'user_preferences'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), unique=True, index=True
    )
    language: Mapped[str] = mapped_column(String(16), default='vi')
    theme: Mapped[str] = mapped_column(String(16), default='light')
    font_size: Mapped[str] = mapped_column(String(16), default='medium')
    push_notifications_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True
    )
    daily_capture_reminder_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True
    )
    daily_capture_reminder_time: Mapped[time | None] = mapped_column(
        Time, nullable=True
    )
    morning_routine_reminder_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True
    )
    evening_routine_reminder_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True
    )
    analysis_result_notifications_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True
    )
    promotion_notifications_enabled: Mapped[bool] = mapped_column(
        Boolean, default=False
    )
    allow_ai_training: Mapped[bool] = mapped_column(Boolean, default=False)
    privacy_settings: Mapped[dict] = mapped_column(JSON, default=dict)
    last_export_requested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    photo_storage_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    email_notification_settings: Mapped[dict] = mapped_column(
        JSON, default=dict
    )
