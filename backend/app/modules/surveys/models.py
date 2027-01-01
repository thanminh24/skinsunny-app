from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base


class SurveyResponse(Base):
    __tablename__ = 'survey_responses'

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: __import__('uuid').uuid4().hex,
    )
    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True
    )
    week_label: Mapped[str] = mapped_column(
        String(10), nullable=False
    )  # "2026-W18"
    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    ai_tip: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(__import__('datetime').timezone.utc),
    )
