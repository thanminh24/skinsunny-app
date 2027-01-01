from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.modules.captures.models import SkinCapture
from app.modules.captures.service import list_captures
from app.modules.users.models import User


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


def test_list_captures_returns_only_analyzed_non_rejected() -> None:
    db = _session()
    user = User(full_name='Diary User', email='diary@test.com')
    db.add(user)
    db.commit()
    db.refresh(user)

    now = datetime.now(timezone.utc)
    db.add_all(
        [
            SkinCapture(
                user_id=user.id,
                image_url='https://example.com/rejected.jpg',
                captured_at=now,
                quality_rejected=True,
                is_analyzed=False,
            ),
            SkinCapture(
                user_id=user.id,
                image_url='https://example.com/pending.jpg',
                captured_at=now,
                quality_rejected=False,
                is_analyzed=False,
            ),
            SkinCapture(
                user_id=user.id,
                image_url='https://example.com/analyzed.jpg',
                captured_at=now,
                quality_rejected=False,
                is_analyzed=True,
            ),
        ]
    )
    db.commit()

    rows = list_captures(db, user)
    assert len(rows) == 1
    assert rows[0].image_url.endswith('analyzed.jpg')
