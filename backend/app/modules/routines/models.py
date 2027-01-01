from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class Routine(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'routines'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    name: Mapped[str] = mapped_column(String(255))
    routine_type: Mapped[str] = mapped_column(String(32), index=True)
    skin_type_target: Mapped[str | None] = mapped_column(
        String(32), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_ai_generated: Mapped[bool] = mapped_column(Boolean, default=False)


class RoutineStep(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'routine_steps'
    __table_args__ = (
        UniqueConstraint(
            'routine_id', 'step_order', name='uq_routine_step_order'
        ),
    )

    routine_id: Mapped[str] = mapped_column(
        ForeignKey('routines.id', ondelete='CASCADE'), index=True
    )
    step_order: Mapped[int] = mapped_column(Integer)
    step_name: Mapped[str] = mapped_column(String(255))
    step_category: Mapped[str | None] = mapped_column(String(64), nullable=True)
    description: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    product_id: Mapped[str | None] = mapped_column(
        ForeignKey('products.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    icon_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    tips: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    frequency_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    caution_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    product_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    media_url: Mapped[str | None] = mapped_column(String(500), nullable=True)


class RoutineStepCompletion(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'routine_step_completions'
    __table_args__ = (
        UniqueConstraint(
            'routine_step_id', 'completed_on', name='uq_step_completion_day'
        ),
    )

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    routine_step_id: Mapped[str] = mapped_column(
        ForeignKey('routine_steps.id', ondelete='CASCADE'), index=True
    )
    completed_on: Mapped[date] = mapped_column(Date, index=True)
    notes: Mapped[str | None] = mapped_column(String(1000), nullable=True)


class SkinCondition(TimestampMixin, Base):
    __tablename__ = 'skin_conditions'

    condition_code: Mapped[str] = mapped_column(String(80), primary_key=True)
    condition_en: Mapped[str] = mapped_column(String(255), index=True)
    condition_vi: Mapped[str] = mapped_column(String(255), index=True)
    routine_version: Mapped[str] = mapped_column(String(120), index=True)
    locale: Mapped[str] = mapped_column(String(16), default='vi-VN', index=True)
    source_refs: Mapped[list[str]] = mapped_column(JSON, default=list)


class ConditionRoutineStep(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'condition_routine_steps'
    __table_args__ = (
        UniqueConstraint(
            'condition_code',
            'routine_version',
            'locale',
            'session',
            'step_order',
            name='uq_condition_routine_step',
        ),
    )

    condition_code: Mapped[str] = mapped_column(
        ForeignKey('skin_conditions.condition_code', ondelete='CASCADE'),
        index=True,
    )
    routine_version: Mapped[str] = mapped_column(String(120), index=True)
    locale: Mapped[str] = mapped_column(String(16), default='vi-VN', index=True)
    session: Mapped[str] = mapped_column(String(32), index=True)
    session_vi: Mapped[str | None] = mapped_column(String(32), nullable=True)
    step_order: Mapped[int] = mapped_column(Integer)
    step_category: Mapped[str] = mapped_column(String(80), index=True)
    step_name: Mapped[str] = mapped_column(String(255))
    product_form: Mapped[str | None] = mapped_column(String(500), nullable=True)
    active_ingredients: Mapped[list[dict]] = mapped_column(JSON, default=list)
    concentration_summary: Mapped[str | None] = mapped_column(
        String(1000), nullable=True
    )
    dose_amount: Mapped[str | None] = mapped_column(Text, nullable=True)
    application_area: Mapped[str | None] = mapped_column(Text, nullable=True)
    how_to_apply: Mapped[str | None] = mapped_column(Text, nullable=True)
    frequency: Mapped[str | None] = mapped_column(Text, nullable=True)
    wait_time: Mapped[str | None] = mapped_column(String(500), nullable=True)
    avoid_or_do_not_mix: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    expected_timeline: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    is_prescription_only: Mapped[bool] = mapped_column(Boolean, default=False)
    source_refs: Mapped[list[str]] = mapped_column(JSON, default=list)


class UserRoutinePlan(Base):
    """Latest personalized routine snapshot for routine-only chatbot context."""

    __tablename__ = 'user_routine_plans'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
    condition_code: Mapped[str] = mapped_column(
        ForeignKey('skin_conditions.condition_code', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    condition_vi: Mapped[str | None] = mapped_column(String(255), nullable=True)
    routine_json: Mapped[dict] = mapped_column(JSON, default=dict)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
