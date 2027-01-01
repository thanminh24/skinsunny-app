from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.surveys.schemas import SurveyResponseOut, SurveySubmitRequest
from app.modules.surveys.service import get_latest_survey, submit_survey
from app.modules.users.models import User

router = APIRouter(prefix='/surveys', tags=['surveys'])


@router.post('', response_model=SurveyResponseOut)
def post_survey(
    payload: SurveySubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SurveyResponseOut:
    return submit_survey(db, current_user, payload.answers)


@router.get('/latest', response_model=SurveyResponseOut | None)
def read_latest_survey(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SurveyResponseOut | None:
    return get_latest_survey(db, current_user)
