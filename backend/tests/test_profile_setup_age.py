from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.modules.users.models import User
from app.modules.users.schemas import ProfileSetupRequest
from app.modules.users.service import complete_profile_setup


def _session():
    engine = create_engine(
        'sqlite:///:memory:',
        future=True,
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )
    return SessionLocal()


def test_profile_setup_preserves_existing_age_when_payload_omits_age() -> None:
    db = _session()
    user = User(full_name='Age User', email='age@test.com', age=28)
    db.add(user)
    db.commit()
    db.refresh(user)

    updated = complete_profile_setup(
        db,
        user,
        ProfileSetupRequest(
            display_name='Age User',
            gender='Female',
            skin_type='normal',
            skin_concerns=['Acne'],
        ),
    )
    assert updated.age == 28


def test_profile_setup_updates_age_when_payload_includes_age() -> None:
    db = _session()
    user = User(full_name='Age User 2', email='age2@test.com', age=28)
    db.add(user)
    db.commit()
    db.refresh(user)

    updated = complete_profile_setup(
        db,
        user,
        ProfileSetupRequest(
            display_name='Age User 2',
            gender='Female',
            age=31,
            skin_type='normal',
            skin_concerns=['Acne'],
        ),
    )
    assert updated.age == 31
