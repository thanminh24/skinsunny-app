from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.storage import delete_owner_media
from app.modules.admin.models import AdminAccessEvent
from app.modules.ai_chat.models import AIChatMessage, AIChatSession
from app.modules.auth.models import OTPVerification
from app.modules.billing.service import sync_user_plan_state
from app.modules.captures.models import SkinAnalysis, SkinCapture
from app.modules.notifications.models import NotificationLog
from app.modules.products.models import ProductScanLog, UserProductFavorite
from app.modules.routines.models import Routine, RoutineStepCompletion
from app.modules.settings.models import UserPreference
from app.modules.users.models import User
from app.modules.users.service import ensure_default_preferences

MERGED_FIELDS = ('email_notification_settings',)
USER_MEDIA_CATEGORIES = ('captures', 'analysis', 'feedback')


def get_preferences(db: Session, user: User) -> UserPreference:
    pref = (
        db.query(UserPreference)
        .filter(UserPreference.user_id == user.id)
        .first()
    )
    if pref:
        return pref
    ensure_default_preferences(db, user.id)
    db.commit()
    return (
        db.query(UserPreference)
        .filter(UserPreference.user_id == user.id)
        .first()
    )


def update_preferences(db: Session, user: User, data: dict) -> UserPreference:
    pref = get_preferences(db, user)
    for field, value in data.items():
        if field in MERGED_FIELDS:
            value = {**(getattr(pref, field) or {}), **(value or {})}
        setattr(pref, field, value)
    db.add(pref)
    db.commit()
    db.refresh(pref)
    return pref


def request_export_data(
    db: Session, user: User
) -> tuple[datetime, dict[str, int]]:
    pref = get_preferences(db, user)
    now = datetime.now(timezone.utc)
    pref.last_export_requested_at = now
    db.add(pref)
    db.commit()
    summary = {
        'captures': db.query(func.count(SkinCapture.id))
        .filter(SkinCapture.user_id == user.id)
        .scalar()
        or 0,
        'analyses': db.query(func.count(SkinAnalysis.id))
        .filter(SkinAnalysis.user_id == user.id)
        .scalar()
        or 0,
        'routines': db.query(func.count(Routine.id))
        .filter(Routine.user_id == user.id)
        .scalar()
        or 0,
        'routine_completions': db.query(func.count(RoutineStepCompletion.id))
        .filter(RoutineStepCompletion.user_id == user.id)
        .scalar()
        or 0,
        'chat_sessions': db.query(func.count(AIChatSession.id))
        .filter(AIChatSession.user_id == user.id)
        .scalar()
        or 0,
        'chat_messages': (
            db.query(func.count(AIChatMessage.id))
            .join(AIChatSession, AIChatSession.id == AIChatMessage.session_id)
            .filter(AIChatSession.user_id == user.id)
            .scalar()
            or 0
        ),
        'scan_logs': db.query(func.count(ProductScanLog.id))
        .filter(ProductScanLog.user_id == user.id)
        .scalar()
        or 0,
        'favorites': db.query(func.count(UserProductFavorite.id))
        .filter(UserProductFavorite.user_id == user.id)
        .scalar()
        or 0,
        'notifications': db.query(func.count(NotificationLog.id))
        .filter(NotificationLog.user_id == user.id)
        .scalar()
        or 0,
    }
    return now, summary


def delete_account(db: Session, user: User) -> None:
    """Delete a user for good: every row they own, then their files."""
    user_id = user.id
    db.query(OTPVerification).filter(
        OTPVerification.email == user.email
    ).delete(synchronize_session=False)
    db.query(AdminAccessEvent).filter(
        AdminAccessEvent.user_id == user_id
    ).delete(synchronize_session=False)
    db.query(User).filter(User.id == user_id).delete(synchronize_session=False)
    db.commit()
    delete_owner_media(user_id, USER_MEDIA_CATEGORIES)


def get_storage_quota(db: Session, user: User) -> dict:
    """Calculate storage usage for the current user."""
    sync_user_plan_state(db, user, commit=True)
    user_dir = Path(settings.upload_dir) / 'captures' / user.id
    used_bytes = 0.0
    photo_count = 0

    if user_dir.exists():
        for f in user_dir.rglob('*'):
            if f.is_file():
                try:
                    used_bytes += f.stat().st_size
                    photo_count += 1
                except OSError:
                    pass

    used_mb = round(used_bytes / (1024 * 1024), 2)

    plan_type = user.plan_type
    quota_mb = 5000.0 if plan_type == 'pro' else 500.0

    return {
        'used_mb': used_mb,
        'quota_mb': quota_mb,
        'photo_count': photo_count,
        'plan_type': plan_type,
    }


def export_user_data(db: Session, user: User) -> bytes:
    """Collect all user data and return as JSON bytes."""
    captures = (
        db.query(SkinCapture).filter(SkinCapture.user_id == user.id).all()
    )
    analyses = (
        db.query(SkinAnalysis).filter(SkinAnalysis.user_id == user.id).all()
    )
    routines = db.query(Routine).filter(Routine.user_id == user.id).all()

    data = {
        'exported_at': datetime.now(timezone.utc).isoformat(),
        'user': {
            'id': user.id,
            'email': user.email,
            'full_name': user.full_name,
            'skin_type': user.skin_type,
            'skin_concerns': user.skin_concerns,
            'plan_type': user.plan_type,
            'plan_started_at': user.plan_started_at.isoformat()
            if user.plan_started_at
            else None,
            'plan_expires_at': user.plan_expires_at.isoformat()
            if user.plan_expires_at
            else None,
            'plan_days_remaining': user.plan_days_remaining,
        },
        'captures': [
            {
                'id': c.id,
                'captured_at': c.captured_at.isoformat()
                if c.captured_at
                else None,
                'capture_type': c.capture_type,
                'is_analyzed': c.is_analyzed,
            }
            for c in captures
        ],
        'analyses': [
            {
                'id': a.id,
                'capture_id': a.capture_id,
                'overall_score': a.overall_score,
                'analyzed_at': a.analyzed_at.isoformat()
                if a.analyzed_at
                else None,
            }
            for a in analyses
        ],
        'routines': [
            {
                'id': r.id,
                'name': r.name,
                'routine_type': r.routine_type,
                'is_active': r.is_active,
            }
            for r in routines
        ],
    }
    return json.dumps(data, ensure_ascii=False, indent=2, default=str).encode(
        'utf-8'
    )
