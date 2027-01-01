from __future__ import annotations

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class Feedback(UUIDMixin, TimestampMixin, Base):
    """A message a user sent from the feedback form."""

    __tablename__ = 'feedback'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    category: Mapped[str] = mapped_column(String(50))
    message: Mapped[str] = mapped_column(String(500))
    image_urls: Mapped[list[str]] = mapped_column(JSON, default=list)
