from __future__ import annotations

import logging
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

from app.core.config import settings
from app.core.email import send_otp_email, send_reset_password_email
from app.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from app.modules.auth.models import (
    AuthAccount,
    OTPVerification,
    PasswordResetToken,
)
from app.modules.auth.schemas import (
    ChangePasswordRequest,
    DevResetPasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResendOTPRequest,
    ResetPasswordRequest,
    VerifyOTPRequest,
)
from app.modules.billing.service import TRIAL_DAYS, sync_user_plan_state
from app.modules.users.models import User
from app.modules.users.service import (
    ensure_default_preferences,
    get_user_by_email,
)

RESET_PASSWORD_EXPIRE_MINUTES = 5


def _generate_otp() -> str:
    return f'{secrets.randbelow(1_000_000):06d}'


def register_user(
    db: Session, payload: RegisterRequest
) -> tuple[User, str, str | None]:
    existing = get_user_by_email(db, payload.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Email already registered',
        )

    user = User(
        full_name=payload.full_name,
        display_name=payload.full_name,
        email=payload.email.lower(),
        age=payload.age,
        skin_concerns=payload.skin_concerns or [],
        skin_type=payload.skin_type,
        skin_types=payload.skin_types
        or ([payload.skin_type] if payload.skin_type else []),
        gender=payload.gender,
        plan_type='trial',
        plan_started_at=datetime.now(timezone.utc),
        plan_expires_at=datetime.now(timezone.utc) + timedelta(days=TRIAL_DAYS),
        plan_days_remaining=TRIAL_DAYS,
    )
    db.add(user)
    db.flush()

    account = AuthAccount(
        user_id=user.id,
        provider='email',
        provider_user_id=user.email,
        password_hash=hash_password(payload.password),
        is_primary=True,
    )
    db.add(account)
    ensure_default_preferences(db, user.id)

    if not settings.require_email_verification:
        user.is_email_verified = True
        db.commit()
        db.refresh(user)
        sync_user_plan_state(db, user, commit=True)
        return user, None, create_access_token(user.id)

    otp_code = _generate_otp()
    otp = OTPVerification(
        user_id=user.id,
        email=user.email,
        purpose='register',
        otp_code=otp_code,
        expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=settings.otp_expire_minutes),
    )
    db.add(otp)

    if settings.expose_otp_preview:
        # Dev mode: auto-verify email, return JWT immediately (no email step)
        user.is_email_verified = True
        db.commit()
        db.refresh(user)
        sync_user_plan_state(db, user, commit=True)
        return user, otp_code, create_access_token(user.id)

    # Production mode: attempt email send BEFORE committing user/account/OTP.
    # If send fails, the uncommitted rows are silently discarded (rollback on
    # session close) and the user can retry registration with the same email.
    _send_otp_or_fail(user.email, otp_code)
    db.commit()
    db.refresh(user)
    sync_user_plan_state(db, user, commit=True)
    return user, otp_code, None


def _send_otp_or_fail(email: str, otp_code: str) -> None:
    if settings.expose_otp_preview:
        # Dev mode: log OTP to console, skip real email send
        logger.info('DEV MODE — OTP for %s: %s', email, otp_code)
        print(f'\n🔑 DEV OTP for {email}: {otp_code}\n', flush=True)
        return
    try:
        sent = send_otp_email(email, otp_code)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail='Unable to send OTP email',
        ) from exc
    if not sent:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail='OTP email service is not configured',
        )


def resend_registration_otp(
    db: Session, payload: ResendOTPRequest
) -> tuple[User, str]:
    user = get_user_by_email(db, payload.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='User not found'
        )
    if user.is_email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Email is already verified',
        )

    now = datetime.now(timezone.utc)
    (
        db.query(OTPVerification)
        .filter(
            OTPVerification.email == user.email,
            OTPVerification.purpose == 'register',
            OTPVerification.verified_at.is_(None),
        )
        .update({OTPVerification.verified_at: now}, synchronize_session=False)
    )
    otp_code = _generate_otp()
    otp = OTPVerification(
        user_id=user.id,
        email=user.email,
        purpose='register',
        otp_code=otp_code,
        expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=settings.otp_expire_minutes),
    )
    db.add(otp)
    # Attempt email send BEFORE committing so a failed send does not leave a
    # useless OTP row in the DB (session will be discarded on rollback).
    _send_otp_or_fail(user.email, otp_code)
    db.commit()
    return user, otp_code


def verify_registration_otp(
    db: Session, payload: VerifyOTPRequest
) -> tuple[str, User]:
    otp = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.email == payload.email.lower(),
            OTPVerification.otp_code == payload.otp_code,
            OTPVerification.purpose == 'register',
            OTPVerification.verified_at.is_(None),
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )
    if not otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail='OTP invalid'
        )
    expires_at = (
        otp.expires_at.replace(tzinfo=timezone.utc)
        if otp.expires_at.tzinfo is None
        else otp.expires_at
    )
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail='OTP expired'
        )

    user = db.get(User, otp.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='User not found'
        )
    now = datetime.now(timezone.utc)
    user.is_email_verified = True
    otp.verified_at = now
    (
        db.query(OTPVerification)
        .filter(
            OTPVerification.email == payload.email.lower(),
            OTPVerification.purpose == 'register',
            OTPVerification.verified_at.is_(None),
            OTPVerification.id != otp.id,
        )
        .update({OTPVerification.verified_at: now}, synchronize_session=False)
    )
    db.add_all([user, otp])
    db.commit()
    db.refresh(user)
    sync_user_plan_state(db, user, commit=True)
    return create_access_token(user.id), user


def login_user(db: Session, payload: LoginRequest) -> tuple[str, User]:
    user = get_user_by_email(db, payload.email)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Invalid credentials',
        )
    account = (
        db.query(AuthAccount)
        .filter(AuthAccount.user_id == user.id, AuthAccount.provider == 'email')
        .first()
    )
    if not account or not verify_password(
        payload.password, account.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Invalid credentials',
        )
    if not user.is_email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Email not verified yet',
        )
    sync_user_plan_state(db, user, commit=True)
    return create_access_token(user.id), user


def forgot_password(
    db: Session, payload: ForgotPasswordRequest
) -> tuple[str, str | None]:
    """Generate a password reset token and email it. Returns (message, token_preview)."""
    from urllib.parse import quote

    user = get_user_by_email(db, payload.email)
    if not user:
        # Don't reveal whether email exists — return success anyway
        return 'Nếu email tồn tại, link reset đã được gửi.', None

    token = secrets.token_hex(32)
    (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used == False,
        )
        .update({PasswordResetToken.used: True}, synchronize_session=False)
    )
    reset = PasswordResetToken(
        user_id=user.id,
        token=token,
        expires_at=datetime.now(timezone.utc)
        + timedelta(minutes=RESET_PASSWORD_EXPIRE_MINUTES),
    )
    db.add(reset)

    reset_url = f'{settings.frontend_url}/reset-password?token={token}&email={quote(user.email)}'

    if not settings.expose_otp_preview:
        try:
            sent = send_reset_password_email(user.email, reset_url)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail='Không thể gửi email đặt lại mật khẩu',
            ) from exc
        if not sent:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail='Dịch vụ email chưa được cấu hình',
            )

    db.commit()
    preview = token if settings.expose_otp_preview else None
    return 'Link reset mật khẩu đã được gửi tới email của bạn.', preview


def reset_password(db: Session, payload: ResetPasswordRequest) -> str:
    """Reset password using a valid token."""
    user = get_user_by_email(db, payload.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Token không hợp lệ hoặc đã hết hạn',
        )

    reset = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.token == payload.token,
            PasswordResetToken.used == False,
        )
        .first()
    )
    if not reset:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Token không hợp lệ hoặc đã hết hạn',
        )

    expires_at = (
        reset.expires_at.replace(tzinfo=timezone.utc)
        if reset.expires_at.tzinfo is None
        else reset.expires_at
    )
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail='Token đã hết hạn'
        )

    # Constant-time comparison
    if not secrets.compare_digest(reset.token, payload.token):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail='Token không hợp lệ'
        )

    account = (
        db.query(AuthAccount)
        .filter(AuthAccount.user_id == user.id, AuthAccount.provider == 'email')
        .first()
    )
    if not account:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Tài khoản không hỗ trợ đổi mật khẩu',
        )

    account.password_hash = hash_password(payload.new_password)
    (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used == False,
        )
        .update({PasswordResetToken.used: True}, synchronize_session=False)
    )
    reset.used = True
    db.add_all([account, reset])
    db.commit()
    return 'Mật khẩu đã được đặt lại thành công.'


def change_password(
    db: Session, user: User, payload: ChangePasswordRequest
) -> str:
    """Change password for authenticated user."""
    account = (
        db.query(AuthAccount)
        .filter(AuthAccount.user_id == user.id, AuthAccount.provider == 'email')
        .first()
    )
    if not account:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Tài khoản không hỗ trợ đổi mật khẩu',
        )

    if not verify_password(payload.current_password, account.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Mật khẩu hiện tại không đúng',
        )

    account.password_hash = hash_password(payload.new_password)
    db.add(account)
    db.commit()
    return 'Mật khẩu đã được thay đổi thành công.'


def dev_reset_password(db: Session, payload: DevResetPasswordRequest) -> str:
    """Dev-only: reset password directly without a token (expose_otp_preview=True only)."""
    user = get_user_by_email(db, payload.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Email không tồn tại',
        )
    account = (
        db.query(AuthAccount)
        .filter(AuthAccount.user_id == user.id, AuthAccount.provider == 'email')
        .first()
    )
    if not account:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Tài khoản không hỗ trợ đổi mật khẩu',
        )
    account.password_hash = hash_password(payload.new_password)
    db.add(account)
    db.commit()
    return 'Mật khẩu đã được đặt lại (dev mode).'
