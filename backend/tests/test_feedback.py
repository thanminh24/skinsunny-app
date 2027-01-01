"""The feedback form stores what the user wrote."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.db import SessionLocal
from app.database.init_db import init_db
from app.main import app
from tests.test_user_data_removal import make_user

PNG = b'\x89PNG\r\n\x1a\n' + b'0' * 32


def send(client, headers, **data):
    files = data.pop('files', None)
    return client.post(
        '/api/v1/feedback', headers=headers, data=data, files=files
    )


def test_feedback_is_stored_with_its_picture(monkeypatch, tmp_path):
    from app.modules.feedback.models import Feedback

    init_db()
    monkeypatch.setattr(settings, 'upload_dir', str(tmp_path))
    client = TestClient(app)
    user_id, _, headers = make_user()
    response = send(
        client,
        headers,
        category='Báo lỗi',
        message='Nút không chạy',
        files=[('images', ('a.png', PNG, 'image/png'))],
    )
    assert response.status_code == 201
    with SessionLocal() as db:
        saved = db.query(Feedback).filter_by(user_id=user_id).one()
        assert saved.message == 'Nút không chạy'
        assert len(saved.image_urls) == 1


def test_bad_feedback_is_refused():
    init_db()
    client = TestClient(app)
    _, _, headers = make_user()
    assert send(client, {}, category='Khác', message='x').status_code == 401
    empty = send(client, headers, category='Khác', message='   ')
    assert empty.status_code == 422
    wrong = send(client, headers, category='abc', message='x')
    assert wrong.status_code == 422
    four = [('images', ('a.png', PNG, 'image/png'))] * 4
    many = send(client, headers, category='Khác', message='x', files=four)
    assert many.status_code == 422
