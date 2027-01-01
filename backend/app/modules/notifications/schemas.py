from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    message: str
    notification_type: str
    is_read: bool
    sent_at: datetime | None = None
    action_url: str | None = None
    metadata_json: dict = {}
    created_at: datetime


class NotificationMarkReadResponse(BaseModel):
    message: str
