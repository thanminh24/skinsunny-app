from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.notifications.schemas import (
    NotificationMarkReadResponse,
    NotificationResponse,
)
from app.modules.notifications.service import (
    list_notifications,
    mark_all_read,
    mark_one_read,
)
from app.modules.users.models import User

router = APIRouter(prefix='/notifications', tags=['notifications'])


@router.get('', response_model=list[NotificationResponse])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[NotificationResponse]:
    return list_notifications(db, current_user)


@router.post('/mark-all-read', response_model=NotificationMarkReadResponse)
def read_all(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> NotificationMarkReadResponse:
    mark_all_read(db, current_user)
    return NotificationMarkReadResponse(
        message='All notifications marked as read.'
    )


@router.post('/{notification_id}/read', response_model=NotificationResponse)
def read_one(
    notification_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> NotificationResponse:
    try:
        return mark_one_read(db, current_user, notification_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
