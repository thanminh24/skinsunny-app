from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.settings.schemas import (
    AccountDeleteResponse,
    PreferenceResponse,
    PreferenceUpdateRequest,
    StorageQuotaResponse,
)
from app.modules.settings.service import (
    delete_account,
    get_preferences,
    get_storage_quota,
    update_preferences,
)
from app.modules.users.models import User

router = APIRouter(prefix='/settings', tags=['settings'])


@router.get('/preferences', response_model=PreferenceResponse)
def read_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PreferenceResponse:
    return get_preferences(db, current_user)


@router.patch('/preferences', response_model=PreferenceResponse)
def patch_preferences(
    payload: PreferenceUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PreferenceResponse:
    return update_preferences(
        db, current_user, payload.model_dump(exclude_unset=True)
    )


@router.get('/storage', response_model=StorageQuotaResponse)
def read_storage_quota(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StorageQuotaResponse:
    quota = get_storage_quota(db, current_user)
    return StorageQuotaResponse(**quota)


@router.delete('/account', response_model=AccountDeleteResponse)
def remove_account(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AccountDeleteResponse:
    delete_account(db, current_user)
    return AccountDeleteResponse(
        message='Account and all its data have been deleted.'
    )
