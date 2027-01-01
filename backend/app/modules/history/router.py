from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.history.schemas import (
    ChartPointResponse,
    HistoryComparisonResponse,
    HistoryTimelineEntry,
)
from app.modules.history.service import (
    chart,
    compare,
    generate_progress_comment,
    timeline,
)
from app.modules.users.models import User

router = APIRouter(prefix='/history', tags=['history'])


@router.get('/timeline', response_model=list[HistoryTimelineEntry])
def get_timeline(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[HistoryTimelineEntry]:
    return timeline(db, current_user, month=month, year=year)


@router.get('/compare', response_model=HistoryComparisonResponse)
def get_compare(
    left_capture_id: str,
    right_capture_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> HistoryComparisonResponse:
    return compare(
        db,
        current_user,
        left_capture_id=left_capture_id,
        right_capture_id=right_capture_id,
    )


@router.get('/chart', response_model=list[ChartPointResponse])
def get_chart(
    days: int = Query(default=30, ge=7, le=365),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ChartPointResponse]:
    return chart(db, current_user, days=days)


@router.get('/ai-comment')
def get_ai_comment(
    days: int = Query(default=30, ge=7, le=90),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return {'comment': generate_progress_comment(db, current_user, days)}
