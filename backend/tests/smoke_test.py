from __future__ import annotations

from fastapi.testclient import TestClient

from app.database.init_db import init_db
from app.main import app


def test_health() -> None:
    init_db()
    client = TestClient(app)
    response = client.get('/health')
    assert response.status_code == 200
    assert response.json()['status'] == 'ok'
