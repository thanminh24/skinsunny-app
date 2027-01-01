from __future__ import annotations

from datetime import datetime, time

from pydantic import BaseModel, ConfigDict


class PreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    language: str
    theme: str
    font_size: str
    push_notifications_enabled: bool
    daily_capture_reminder_enabled: bool
    daily_capture_reminder_time: time | None = None
    morning_routine_reminder_enabled: bool
    evening_routine_reminder_enabled: bool
    analysis_result_notifications_enabled: bool
    promotion_notifications_enabled: bool
    allow_ai_training: bool
    privacy_settings: dict = {}
    last_export_requested_at: datetime | None = None
    photo_storage_enabled: bool = False
    email_notification_settings: dict = {}


class PreferenceUpdateRequest(BaseModel):
    language: str | None = None
    theme: str | None = None
    font_size: str | None = None
    push_notifications_enabled: bool | None = None
    daily_capture_reminder_enabled: bool | None = None
    daily_capture_reminder_time: time | None = None
    morning_routine_reminder_enabled: bool | None = None
    evening_routine_reminder_enabled: bool | None = None
    analysis_result_notifications_enabled: bool | None = None
    promotion_notifications_enabled: bool | None = None
    allow_ai_training: bool | None = None
    privacy_settings: dict | None = None
    photo_storage_enabled: bool | None = None
    email_notification_settings: dict | None = None


class ExportDataResponse(BaseModel):
    requested_at: datetime
    summary: dict[str, int]
    note: str


class AccountDeleteResponse(BaseModel):
    message: str


class StorageQuotaResponse(BaseModel):
    used_mb: float
    quota_mb: float
    photo_count: int
    plan_type: str
