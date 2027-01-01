from __future__ import annotations
import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.modules.users.schemas import UserResponse


def _validate_password_complexity(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Mật khẩu phải có ít nhất 8 ký tự")
    if not re.search(r"[A-Z]", v):
        raise ValueError("Mật khẩu phải có ít nhất 1 chữ hoa")
    if not re.search(r"[a-z]", v):
        raise ValueError("Mật khẩu phải có ít nhất 1 chữ thường")
    if not re.search(r"[0-9!@#$%^&*()_+\-=\[\]{};':\"\\|,.<>/?]", v):
        raise ValueError("Mật khẩu phải có ít nhất 1 số hoặc ký tự đặc biệt")
    return v


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    age: int | None = None
    gender: str | None = None
    skin_type: str | None = None
    skin_types: list[str] | None = None
    skin_concerns: list[str] | None = None

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return _validate_password_complexity(v)


class RegisterResponse(BaseModel):
    message: str
    user_id: str
    otp_preview: str | None = None
    # Populated in dev mode (expose_otp_preview=True) — user is auto-verified, JWT returned immediately
    access_token: str | None = None
    token_type: str = 'bearer'
    user: UserResponse | None = None
    onboarding_required: bool | None = None


class DevResetPasswordRequest(BaseModel):
    email: EmailStr
    new_password: str = Field(min_length=8, max_length=128)


class VerifyOTPRequest(BaseModel):
    email: EmailStr
    otp_code: str = Field(min_length=4, max_length=8)


class ResendOTPRequest(BaseModel):
    email: EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = 'bearer'
    user: UserResponse
    onboarding_required: bool


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    message: str
    reset_preview: str | None = None


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    token: str = Field(min_length=64, max_length=64)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        return _validate_password_complexity(v)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        return _validate_password_complexity(v)
