from __future__ import annotations

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

PHONE_PATTERN = re.compile(r'^\+?[0-9][0-9\s().-]{7,18}[0-9]$')
MIN_AGE = 13
MAX_AGE = 120
MIN_NAME_LENGTH = 2


def _validate_phone(value: str | None) -> str | None:
    if value is None or not value.strip():
        return value
    normalized = value.strip()
    digits = re.sub(r'\D', '', normalized)
    if (
        len(digits) < 9
        or len(digits) > 15
        or not PHONE_PATTERN.match(normalized)
    ):
        raise ValueError('Số điện thoại không hợp lệ')
    return normalized


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    display_name: str | None = None
    avatar_url: str | None = None
    email: EmailStr
    phone: str | None = None
    age: int | None = None
    gender: str | None = None
    skin_type: str | None = None
    skin_types: list[str] = []
    skin_concerns: list[str] = []
    is_active: bool
    is_email_verified: bool
    onboarding_completed: bool
    plan_type: str = 'trial'
    plan_started_at: datetime | None = None
    plan_expires_at: datetime | None = None
    plan_days_remaining: int = 0
    must_choose_subscription: bool = False
    subscription_notice: str | None = None
    skin_sensitivity: str | None = None
    skincare_experience: str | None = None
    is_admin: bool = False


class ProfileSetupRequest(BaseModel):
    display_name: str | None = None
    gender: str | None = None
    age: int | None = None
    skin_type: str
    skin_types: list[str] | None = None
    skin_concerns: list[str]
    skincare_experience: str | None = None


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=255)
    display_name: str | None = None
    avatar_url: str | None = None
    phone: str | None = None
    age: int | None = Field(default=None, ge=MIN_AGE, le=MAX_AGE)
    gender: str | None = None
    skin_type: str | None = None
    skin_types: list[str] | None = None
    skin_concerns: list[str] | None = None

    @field_validator('full_name')
    @classmethod
    def validate_full_name(cls, value: str | None) -> str:
        name = (value or '').strip()
        if len(name) < MIN_NAME_LENGTH:
            raise ValueError('Họ và tên phải có ít nhất 2 ký tự')
        return name

    @field_validator('phone')
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        return _validate_phone(value)
