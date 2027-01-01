"""Photos and accounts must really be gone after a delete request."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.db import SessionLocal
from app.core.security import create_access_token
from app.database.init_db import init_db
from app.main import app
from app.modules.admin.models import AdminAccessEvent
from app.modules.captures.models import SkinAnalysis, SkinCapture
from app.modules.products.models import Product
from app.modules.routines.models import Routine, RoutineStep
from app.modules.users.models import User

SCORES = dict.fromkeys(
    (
        'overall_score',
        'hydration_score',
        'brightness_score',
        'texture_score',
        'pores_score',
        'acne_score',
        'dark_spots_score',
        'wrinkle_score',
        'barrier_index',
        'glow_index',
        'smoothness_index',
        'recovery_capacity',
    ),
    70,
)


@pytest.fixture
def client(monkeypatch, tmp_path):
    init_db()
    monkeypatch.setattr(settings, 'upload_dir', str(tmp_path))
    return TestClient(app)


def make_user() -> tuple[str, str, dict[str, str]]:
    """Creates a verified user; returns the id, e-mail and login header."""
    email = f'{uuid4().hex}@example.com'
    with SessionLocal() as db:
        user = User(
            email=email,
            full_name='Test',
            is_active=True,
        )
        db.add(user)
        db.commit()
        token = create_access_token(user.id)
        return user.id, email, {'Authorization': f'Bearer {token}'}


def add_photo(user_id: str, folder: str = 'captures') -> tuple[str, Path]:
    """Stores a file the way an upload does; returns address and path."""
    name = f'{uuid4().hex}.jpg'
    path = Path(settings.upload_dir) / folder / user_id / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b'\xff\xd8\xff photo')
    base = settings.public_base_url.rstrip('/')
    return f'{base}/media/{folder}/{user_id}/{name}', path


def add_scan(user_id: str) -> list[Path]:
    """Stores one analysed photo with its overlay; returns the files."""
    url, photo = add_photo(user_id)
    overlay_url, overlay = add_photo(user_id, 'analysis')
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        capture = SkinCapture(
            user_id=user_id, image_url=url, thumbnail_url=url, captured_at=now
        )
        db.add(capture)
        db.flush()
        db.add(
            SkinAnalysis(
                capture_id=capture.id,
                user_id=user_id,
                analyzed_at=now,
                **SCORES,
                ai_summary='ok',
                heatmap_url=overlay_url,
            )
        )
        db.commit()
    return [photo, overlay]


def test_delete_all_photos_removes_the_files(client):
    user_id, _, headers = make_user()
    files = add_scan(user_id)
    other_id, _, _ = make_user()
    other_files = add_scan(other_id)
    response = client.delete('/api/v1/captures/all', headers=headers)
    assert response.status_code == 200
    assert [path.exists() for path in files] == [False, False]
    assert [path.exists() for path in other_files] == [True, True]


def test_delete_account_removes_every_trace(client):
    user_id, email, headers = make_user()
    files = add_scan(user_id)
    with SessionLocal() as db:
        routine = Routine(user_id=user_id, name='R', routine_type='morning')
        db.add_all([routine, Product(owner_user_id=user_id, name='P')])
        db.flush()
        db.add(
            RoutineStep(
                routine_id=routine.id,
                step_order=1,
                step_name='S',
                step_category='cleanser',
            )
        )
        db.commit()
        routine_id = routine.id
    client.get('/api/v1/users/me', headers=headers)
    response = client.delete('/api/v1/settings/account', headers=headers)
    assert response.status_code == 200
    assert not any(path.exists() for path in files)
    with SessionLocal() as db:
        assert db.query(User).filter(User.email == email).count() == 0
        for model in (SkinCapture, SkinAnalysis, Routine):
            assert db.query(model).filter_by(user_id=user_id).count() == 0
        assert (
            db.query(AdminAccessEvent).filter_by(user_id=user_id).count() == 0
        )
        assert db.query(Product).filter_by(owner_user_id=user_id).count() == 0
        assert (
            db.query(RoutineStep).filter_by(routine_id=routine_id).count() == 0
        )
    assert client.get('/api/v1/users/me', headers=headers).status_code == 401
