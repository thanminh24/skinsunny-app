from __future__ import annotations

from sqlalchemy.orm import Session

from app.modules.settings.models import UserPreference
from app.modules.users.models import User
from app.modules.users.schemas import ProfileSetupRequest, UserUpdateRequest


def _normalize_skin_types(
    skin_type: str | None, skin_types: list[str] | None
) -> list[str]:
    values = [
        item.strip().lower()
        for item in (skin_types or [])
        if item and item.strip()
    ]
    if skin_type and skin_type.strip():
        primary = skin_type.strip().lower()
        if primary not in values:
            values.insert(0, primary)
    return values


def ensure_default_preferences(db: Session, user_id: str) -> UserPreference:
    pref = (
        db.query(UserPreference)
        .filter(UserPreference.user_id == user_id)
        .first()
    )
    if pref:
        return pref
    pref = UserPreference(user_id=user_id)
    db.add(pref)
    db.flush()
    return pref


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.query(User).filter(User.email == email.lower()).first()


def update_profile(db: Session, user: User, payload: UserUpdateRequest) -> User:
    data = payload.model_dump(exclude_unset=True)
    skin_types = data.pop('skin_types', None)
    skin_type = data.get('skin_type')
    for field, value in data.items():
        setattr(user, field, value)
    if skin_types is not None:
        user.skin_types = _normalize_skin_types(skin_type, skin_types)
        user.skin_type = user.skin_types[0] if user.skin_types else None
    elif skin_type is not None:
        user.skin_type = skin_type
        user.skin_types = _normalize_skin_types(skin_type, user.skin_types)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def complete_profile_setup(
    db: Session, user: User, payload: ProfileSetupRequest
) -> User:
    user.display_name = (
        payload.display_name or user.display_name or user.full_name
    )
    user.gender = payload.gender
    if payload.age is not None:
        user.age = payload.age
    user.skin_types = _normalize_skin_types(
        payload.skin_type, payload.skin_types
    )
    user.skin_type = (
        user.skin_types[0] if user.skin_types else payload.skin_type
    )
    user.skin_concerns = payload.skin_concerns
    user.skincare_experience = payload.skincare_experience
    user.onboarding_completed = True
    ensure_default_preferences(db, user.id)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
