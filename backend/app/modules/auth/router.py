from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.limiter import limiter
from app.modules.auth.schemas import (
    ChangePasswordRequest,
    DevResetPasswordRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    RegisterRequest,
    RegisterResponse,
    ResendOTPRequest,
    ResetPasswordRequest,
    TokenResponse,
    VerifyOTPRequest,
)
from app.modules.auth.service import (
    change_password,
    dev_reset_password,
    forgot_password,
    login_user,
    register_user,
    resend_registration_otp,
    reset_password,
    verify_registration_otp,
)
from app.modules.users.models import User

router = APIRouter(prefix='/auth', tags=['auth'])


@router.post('/register', response_model=RegisterResponse)
def register(
    payload: RegisterRequest, db: Session = Depends(get_db)
) -> RegisterResponse:
    from app.modules.users.schemas import UserResponse

    user, otp_code, auto_token = register_user(db, payload)
    if auto_token:
        return RegisterResponse(
            message='Đăng ký thành công (dev: đã xác minh tự động).',
            user_id=user.id,
            otp_preview=otp_code,
            access_token=auto_token,
            user=UserResponse.model_validate(user),
            onboarding_required=not user.onboarding_completed,
        )
    return RegisterResponse(
        message='User registered. Use OTP to verify email.',
        user_id=user.id,
        otp_preview=otp_code if settings.expose_otp_preview else None,
    )


@router.post('/verify-otp', response_model=TokenResponse)
@limiter.limit('10/minute')
def verify_otp(
    request: Request, payload: VerifyOTPRequest, db: Session = Depends(get_db)
) -> TokenResponse:
    token, user = verify_registration_otp(db, payload)
    return TokenResponse(
        access_token=token,
        user=user,
        onboarding_required=not user.onboarding_completed,
    )


@router.post('/resend-otp', response_model=RegisterResponse)
@limiter.limit('5/minute')
def resend_otp(
    request: Request, payload: ResendOTPRequest, db: Session = Depends(get_db)
) -> RegisterResponse:
    user, otp_code = resend_registration_otp(db, payload)
    return RegisterResponse(
        message='OTP resent. Use OTP to verify email.',
        user_id=user.id,
        otp_preview=otp_code if settings.expose_otp_preview else None,
    )


@router.post('/login', response_model=TokenResponse)
@limiter.limit('10/minute')
def login(
    request: Request, payload: LoginRequest, db: Session = Depends(get_db)
) -> TokenResponse:
    token, user = login_user(db, payload)
    return TokenResponse(
        access_token=token,
        user=user,
        onboarding_required=not user.onboarding_completed,
    )


@router.post('/forgot-password', response_model=ForgotPasswordResponse)
@limiter.limit('5/minute')
def post_forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    message, preview = forgot_password(db, payload)
    return ForgotPasswordResponse(message=message, reset_preview=preview)


@router.post('/reset-password')
@limiter.limit('5/minute')
def post_reset_password(
    request: Request,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> dict:
    message = reset_password(db, payload)
    return {'message': message}


@router.post('/change-password')
def post_change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    message = change_password(db, current_user, payload)
    return {'message': message}


@router.post('/dev-reset-password')
def post_dev_reset_password(
    payload: DevResetPasswordRequest, db: Session = Depends(get_db)
) -> dict:
    """Dev-only endpoint. Returns 404 in production (expose_otp_preview=False)."""
    from fastapi import HTTPException

    if not settings.expose_otp_preview:
        raise HTTPException(status_code=404, detail='Not found')
    message = dev_reset_password(db, payload)
    return {'message': message}
