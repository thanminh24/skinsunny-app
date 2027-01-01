from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.routines.schemas import (
    CompleteStepRequest,
    RoutineCreateRequest,
    RoutineDetailResponse,
    RoutineResponse,
)
from app.modules.routines.service import (
    activate_routine,
    complete_step,
    create_routine,
    ensure_default_routines,
    get_active_routine_synced,
    get_routine_detail,
    list_routines,
    regenerate_routine,
)
from app.modules.users.models import User

router = APIRouter(prefix='/routines', tags=['routines'])


@router.get('', response_model=list[RoutineResponse])
def get_routines(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[RoutineResponse]:
    routines = list_routines(db, current_user)
    if not routines:
        routines = ensure_default_routines(db, current_user)
    return routines


@router.post('', response_model=RoutineResponse)
def post_routine(
    payload: RoutineCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RoutineResponse:
    return create_routine(db, current_user, payload.model_dump())


@router.get('/active', response_model=RoutineDetailResponse)
def get_active(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RoutineDetailResponse:
    return RoutineDetailResponse(**get_active_routine_synced(db, current_user))


@router.post('/{routine_id}/activate', response_model=RoutineDetailResponse)
def post_activate_routine(
    routine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RoutineDetailResponse:
    return RoutineDetailResponse(
        **activate_routine(db, current_user, routine_id)
    )


@router.get('/{routine_id}', response_model=RoutineDetailResponse)
def read_routine(
    routine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RoutineDetailResponse:
    return RoutineDetailResponse(
        **get_routine_detail(db, current_user, routine_id)
    )


@router.post('/{routine_id}/steps/{step_id}/complete')
def post_complete_step(
    routine_id: str,
    step_id: str,
    payload: CompleteStepRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    completion = complete_step(
        db,
        current_user,
        routine_id,
        step_id,
        completed_on=payload.completed_on,
        notes=payload.notes,
    )
    return {'message': 'Step completed.', 'completion_id': completion.id}


@router.post('/{routine_id}/regenerate', response_model=RoutineDetailResponse)
def post_regenerate_routine(
    routine_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RoutineDetailResponse:
    return RoutineDetailResponse(
        **regenerate_routine(db, current_user, routine_id)
    )
