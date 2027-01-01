from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.users.models import User
from app.modules.users.schemas import (
    ProfileSetupRequest,
    UserResponse,
    UserUpdateRequest,
)
from app.modules.users.service import complete_profile_setup, update_profile

router = APIRouter(prefix='/users', tags=['users'])


@router.get('/me', response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.patch('/me', response_model=UserResponse)
def patch_me(
    payload: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> User:
    return update_profile(db, current_user, payload)


@router.post('/profile/setup', response_model=UserResponse)
def setup_profile(
    payload: ProfileSetupRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> User:
    return complete_profile_setup(db, current_user, payload)
