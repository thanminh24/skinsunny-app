from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.dashboard.schemas import DashboardResponse
from app.modules.dashboard.service import home_summary
from app.modules.users.models import User


router = APIRouter(prefix='/dashboard', tags=['dashboard'])


@router.get('/home', response_model=DashboardResponse)
def get_home_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardResponse:
    return DashboardResponse(**home_summary(db, current_user))
