from __future__ import annotations

from datetime import datetime, timezone

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.limiter import limiter
from app.core.storage import delete_local_media, resolve_local_path, save_upload
from app.modules.captures.image_quality_checker import check_image_quality
from app.modules.captures.schemas import (
    AnalysisResponse,
    CaptureCreateRequest,
    CaptureResponse,
    CaptureWithAnalysisResponse,
)
from app.modules.captures.service import (
    analyze_capture,
    create_capture,
    delete_all_captures,
    get_analysis_by_capture,
    get_capture_for_user,
    get_today_capture,
    list_captures,
)
from app.modules.users.models import User

router = APIRouter(prefix='/captures', tags=['captures'])


@router.post('', response_model=CaptureResponse)
def post_capture(
    payload: CaptureCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CaptureResponse:
    return create_capture(db, current_user, payload.model_dump())


@router.post('/upload', response_model=CaptureResponse)
@limiter.limit('10/minute')
async def upload_capture(
    request: Request,
    file: UploadFile = File(...),
    captured_at: datetime | None = Form(default=None),
    capture_type: str = Form(default='daily'),
    lighting_score: float = Form(default=80, ge=0, le=100),
    focus_score: float = Form(default=80, ge=0, le=100),
    angle_score: float = Form(default=80, ge=0, le=100),
    notes: str | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CaptureResponse:
    image_url = await save_upload(
        file, category='captures', owner_id=current_user.id
    )
    quality = None
    image_path = resolve_local_path(image_url)
    if image_path:
        quality = check_image_quality(image_path)
    if quality and quality.rejected:
        delete_local_media(image_url)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                'message': quality.rejection_reason
                or 'Ảnh không đạt yêu cầu chất lượng.',
                'quality_rejected': True,
                'quality_reason': quality.rejection_reason,
                'lighting_score': quality.lighting_score,
                'focus_score': quality.focus_score,
                'angle_score': quality.angle_score,
            },
        )
    return create_capture(
        db,
        current_user,
        {
            'image_url': image_url,
            'thumbnail_url': image_url,
            'captured_at': captured_at or datetime.now(timezone.utc),
            'capture_type': capture_type,
            'lighting_score': quality.lighting_score
            if quality
            else lighting_score,
            'focus_score': quality.focus_score if quality else focus_score,
            'angle_score': quality.angle_score if quality else angle_score,
            'notes': notes,
            'quality_rejected': quality.rejected if quality else False,
            'quality_reason': quality.rejection_reason if quality else None,
        },
    )


@router.get('', response_model=list[CaptureResponse])
def get_captures(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[CaptureResponse]:
    return list_captures(db, current_user)


@router.get('/today', response_model=CaptureResponse | None)
def read_today_capture(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CaptureResponse | None:
    return get_today_capture(db, current_user)


@router.get('/{capture_id}', response_model=CaptureResponse)
def read_capture(
    capture_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CaptureResponse:
    return get_capture_for_user(db, current_user, capture_id)


@router.post('/{capture_id}/analyze', response_model=AnalysisResponse)
@limiter.limit('5/minute')
def post_analyze_capture(
    request: Request,
    capture_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AnalysisResponse:
    return analyze_capture(db, current_user, capture_id)


@router.get(
    '/{capture_id}/analysis', response_model=CaptureWithAnalysisResponse
)
def read_capture_analysis(
    capture_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CaptureWithAnalysisResponse:
    capture = get_capture_for_user(db, current_user, capture_id)
    analysis = get_analysis_by_capture(db, capture_id)
    return CaptureWithAnalysisResponse(capture=capture, analysis=analysis)


@router.delete('/all', status_code=200)
def delete_all_user_captures(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    count = delete_all_captures(db, current_user)
    return {
        'deleted': count,
        'message': f'Đã xóa {count} ảnh khỏi tài khoản của bạn',
    }
