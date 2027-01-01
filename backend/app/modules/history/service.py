from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.captures.models import (
    SkinAnalysis,
    SkinCapture,
    SkinMetricHistory,
)
from app.modules.captures.service import diary_captures_query
from app.modules.history.schemas import (
    ChartPointResponse,
    ComparisonMetricDelta,
    HistoryComparisonResponse,
    HistoryTimelineEntry,
)
from app.modules.users.models import User


def timeline(
    db: Session, user: User, month: int | None = None, year: int | None = None
) -> list[HistoryTimelineEntry]:
    query = diary_captures_query(db, user)
    if month and year:
        start = datetime(year, month, 1, tzinfo=timezone.utc)
        end = datetime(
            year + (1 if month == 12 else 0),
            1 if month == 12 else month + 1,
            1,
            tzinfo=timezone.utc,
        )
        query = query.filter(
            SkinCapture.captured_at >= start, SkinCapture.captured_at < end
        )
    captures = query.order_by(SkinCapture.captured_at.desc()).all()

    # Deduplicate: keep only the latest capture per day
    seen_dates: set[str] = set()
    daily_captures: list[SkinCapture] = []
    for capture in captures:
        day_key = capture.captured_at.strftime('%Y-%m-%d')
        if day_key not in seen_dates:
            seen_dates.add(day_key)
            daily_captures.append(capture)

    # Batch-fetch all analyses in one query to avoid N+1
    capture_ids = [c.id for c in daily_captures]
    analyses_map: dict[str, SkinAnalysis] = {}
    if capture_ids:
        analyses = (
            db.query(SkinAnalysis)
            .filter(SkinAnalysis.capture_id.in_(capture_ids))
            .order_by(SkinAnalysis.analyzed_at.desc())
            .all()
        )
        for a in analyses:
            if a.capture_id not in analyses_map:
                analyses_map[a.capture_id] = a

    rows: list[HistoryTimelineEntry] = []
    for capture in daily_captures:
        analysis = analyses_map.get(capture.id)
        rows.append(
            HistoryTimelineEntry(
                capture_id=capture.id,
                captured_at=capture.captured_at,
                thumbnail_url=capture.thumbnail_url,
                overall_score=analysis.overall_score if analysis else None,
                notes=capture.notes,
                acne_score=analysis.acne_score if analysis else None,
                oiliness=(100 - analysis.pores_score) if analysis else None,
                redness=(100 - analysis.brightness_score) if analysis else None,
                texture_score=analysis.texture_score if analysis else None,
            )
        )
    return rows


def compare(
    db: Session, user: User, left_capture_id: str, right_capture_id: str
) -> HistoryComparisonResponse:
    left_capture = (
        db.query(SkinCapture)
        .filter(
            SkinCapture.id == left_capture_id, SkinCapture.user_id == user.id
        )
        .first()
    )
    right_capture = (
        db.query(SkinCapture)
        .filter(
            SkinCapture.id == right_capture_id, SkinCapture.user_id == user.id
        )
        .first()
    )
    if not left_capture or not right_capture:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='One or both captures not found',
        )

    left = (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.capture_id == left_capture_id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )
    right = (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.capture_id == right_capture_id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )
    if not left or not right:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Both captures need analyses before comparison',
        )

    metric_names = [
        ('overall_score', 'Overall'),
        ('hydration_score', 'Hydration'),
        ('brightness_score', 'Brightness'),
        ('texture_score', 'Texture'),
        ('pores_score', 'Pores'),
        ('acne_score', 'Acne'),
        ('dark_spots_score', 'Dark Spots'),
        ('wrinkle_score', 'Wrinkles'),
    ]
    metrics = [
        ComparisonMetricDelta(
            name=label,
            left=getattr(left, field),
            right=getattr(right, field),
            delta=getattr(right, field) - getattr(left, field),
        )
        for field, label in metric_names
    ]
    improvements = [item.name for item in metrics if item.delta > 0]
    declines = [item.name for item in metrics if item.delta < 0]
    if improvements and not declines:
        ai_comment = (
            f'Xu hướng đang cải thiện rõ ở: {", ".join(improvements[:4])}.'
        )
    elif declines and not improvements:
        ai_comment = f'Một vài chỉ số đi xuống: {", ".join(declines[:4])}. Nên xem lại routine và tần suất treatment.'
    else:
        ai_comment = 'Da đang thay đổi theo hướng hỗn hợp: có chỉ số tốt hơn và có chỉ số cần theo dõi thêm.'
    return HistoryComparisonResponse(
        left_capture_id=left_capture_id,
        right_capture_id=right_capture_id,
        metrics=metrics,
        ai_comment=ai_comment,
    )


def chart(db: Session, user: User, days: int = 30) -> list[ChartPointResponse]:
    since = datetime.now(timezone.utc) - timedelta(days=days)
    records = (
        db.query(SkinMetricHistory)
        .filter(
            SkinMetricHistory.user_id == user.id,
            SkinMetricHistory.recorded_at >= since,
        )
        .order_by(SkinMetricHistory.recorded_at.asc())
        .all()
    )
    return [
        ChartPointResponse.model_validate(item, from_attributes=True)
        for item in records
    ]


def generate_progress_comment(db: Session, user: User, days: int = 30) -> str:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    rows = (
        db.query(SkinMetricHistory)
        .filter(
            SkinMetricHistory.user_id == user.id,
            SkinMetricHistory.recorded_at >= cutoff,
        )
        .order_by(SkinMetricHistory.recorded_at.asc())
        .all()
    )
    if len(rows) < 2:
        return 'Hãy chụp ảnh mỗi ngày để AI theo dõi tiến trình da của bạn nhé!'

    first, last = rows[0], rows[-1]
    delta = last.overall_score - first.overall_score

    from app.core.config import settings as _settings

    if not _settings.openrouter_enabled:
        if delta >= 5:
            return f'Da bạn đã cải thiện {delta} điểm trong {days} ngày qua. Tuyệt vời!'
        if delta <= -5:
            return f'Da bạn giảm {abs(delta)} điểm — hãy kiên trì với routine nhé, mỗi ngày đều quan trọng!'
        return 'Da bạn đang ổn định. Tiếp tục duy trì thói quen chăm sóc tốt!'

    from app.core.llm_client import chat

    messages = [
        {
            'role': 'system',
            'content': (
                'Bạn là trợ lý skincare thân thiện. Nhận xét về tiến trình da của user '
                'theo hướng TÍCH CỰC và ĐỘNG VIÊN. Tối đa 2 câu ngắn. Tiếng Việt. '
                'Không dùng bullet. Không chào hỏi.'
            ),
        },
        {
            'role': 'user',
            'content': (
                f'Điểm da đầu kỳ: {first.overall_score}/100. '
                f'Điểm da cuối kỳ: {last.overall_score}/100. '
                f'Thời gian: {days} ngày.'
            ),
        },
    ]
    try:
        return chat(messages=messages, max_tokens=80, temperature=0.6)
    except Exception:
        if delta >= 0:
            return f'Da bạn đã tăng {delta} điểm — sự kiên trì của bạn đang được đền đáp!'
        return 'Mỗi ngày chăm sóc là một bước tiến. Hãy tiếp tục nhé!'
