from __future__ import annotations

from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class AIChatSession(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'ai_chat_sessions'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    title: Mapped[str] = mapped_column(String(255))
    session_type: Mapped[str] = mapped_column(String(32), default='general')
    context_capture_id: Mapped[str | None] = mapped_column(
        ForeignKey('skin_captures.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    context_analysis_id: Mapped[str | None] = mapped_column(
        ForeignKey('skin_analyses.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    context_product_id: Mapped[str | None] = mapped_column(
        ForeignKey('products.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    context_routine_id: Mapped[str | None] = mapped_column(
        ForeignKey('routines.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_message_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )


class AIChatMessage(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'ai_chat_messages'

    session_id: Mapped[str] = mapped_column(
        ForeignKey('ai_chat_sessions.id', ondelete='CASCADE'), index=True
    )
    role: Mapped[str] = mapped_column(String(16), index=True)
    content: Mapped[str] = mapped_column(String(4000))
    message_type: Mapped[str] = mapped_column(String(32), default='text')
    attachments: Mapped[list[dict]] = mapped_column(JSON, default=list)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
