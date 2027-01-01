from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.storage import delete_owner_media
from app.modules.captures.analysis_engine import build_analysis_payload
from app.modules.captures.models import (
    SkinAnalysis,
    SkinCapture,
    SkinMetricHistory,
)
from app.modules.notifications.service import create_notification
from app.modules.users.models import User

PHOTO_CATEGORIES = ('captures', 'analysis')


def diary_captures_query(db: Session, user: User):
    """Captures eligible for diary, streak, and history views."""
    return db.query(SkinCapture).filter(
        SkinCapture.user_id == user.id,
        SkinCapture.quality_rejected == False,  # noqa: E712
        SkinCapture.is_analyzed == True,
    )


def create_capture(db: Session, user: User, data: dict) -> SkinCapture:
    data.setdefault('quality_rejected', False)
    data.setdefault('quality_reason', None)
    data.setdefault('lighting_score', 80)
    data.setdefault('focus_score', 80)
    data.setdefault('angle_score', 80)

    capture = SkinCapture(user_id=user.id, **data)
    db.add(capture)
    db.commit()
    db.refresh(capture)
    return capture


def list_captures(
    db: Session, user: User, limit: int = 30
) -> list[SkinCapture]:
    return (
        diary_captures_query(db, user)
        .order_by(SkinCapture.captured_at.desc())
        .limit(limit)
        .all()
    )


def get_today_capture(db: Session, user: User) -> SkinCapture | None:
    today = datetime.now(timezone.utc).date()
    captures = list_captures(db, user, limit=10)
    for capture in captures:
        captured_date = (
            capture.captured_at.date()
            if capture.captured_at.tzinfo is None
            else capture.captured_at.astimezone(timezone.utc).date()
        )
        if captured_date == today:
            return capture
    return None


def get_capture_for_user(
    db: Session, user: User, capture_id: str
) -> SkinCapture:
    capture = (
        db.query(SkinCapture)
        .filter(SkinCapture.id == capture_id, SkinCapture.user_id == user.id)
        .first()
    )
    if not capture:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='Capture not found'
        )
    return capture


def get_analysis_by_capture(
    db: Session, capture_id: str
) -> SkinAnalysis | None:
    return (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.capture_id == capture_id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )


def analyze_capture(db: Session, user: User, capture_id: str) -> SkinAnalysis:
    capture = get_capture_for_user(db, user, capture_id)
    if capture.quality_rejected:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=capture.quality_reason
            or 'Ảnh không đạt yêu cầu chất lượng để phân tích.',
        )
    existing = get_analysis_by_capture(db, capture.id)
    if existing:
        return existing

    payload = build_analysis_payload(capture, user)
    analysis = SkinAnalysis(
        capture_id=capture.id,
        user_id=user.id,
        analyzed_at=datetime.now(timezone.utc),
        **payload,
    )
    capture.is_analyzed = True
    history = SkinMetricHistory(
        user_id=user.id,
        analysis_id=analysis.id,
        recorded_at=analysis.analyzed_at,
        overall_score=analysis.overall_score,
        hydration_score=analysis.hydration_score,
        brightness_score=analysis.brightness_score,
        texture_score=analysis.texture_score,
        acne_score=analysis.acne_score,
        dark_spots_score=analysis.dark_spots_score,
        pores_score=analysis.pores_score,
        period_label='daily',
    )
    db.add_all([capture, analysis])
    db.flush()
    history.analysis_id = analysis.id
    db.add(history)
    create_notification(
        db,
        user.id,
        title='Kết quả phân tích đã sẵn sàng',
        message='Bạn có thể xem điểm da và gợi ý AI mới nhất.',
        notification_type='analysis_result',
        action_url='/history',
        metadata_json={'capture_id': capture.id, 'analysis_id': analysis.id},
    )
    db.commit()
    db.refresh(analysis)
    return analysis


def delete_all_captures(db: Session, user: User) -> int:
    """Delete all photos of a user: the rows, then the files."""
    capture_ids = [
        r[0]
        for r in db.query(SkinCapture.id)
        .filter(SkinCapture.user_id == user.id)
        .all()
    ]
    if not capture_ids:
        delete_owner_media(user.id, PHOTO_CATEGORIES)
        return 0
    analysis_ids = [
        r[0]
        for r in db.query(SkinAnalysis.id)
        .filter(SkinAnalysis.capture_id.in_(capture_ids))
        .all()
    ]
    if analysis_ids:
        db.query(SkinMetricHistory).filter(
            SkinMetricHistory.analysis_id.in_(analysis_ids)
        ).delete(synchronize_session=False)
        db.query(SkinAnalysis).filter(SkinAnalysis.id.in_(analysis_ids)).delete(
            synchronize_session=False
        )
    deleted = (
        db.query(SkinCapture)
        .filter(SkinCapture.user_id == user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    delete_owner_media(user.id, PHOTO_CATEGORIES)
    return deleted
