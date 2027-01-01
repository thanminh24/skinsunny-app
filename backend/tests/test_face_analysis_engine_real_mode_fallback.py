from __future__ import annotations

from datetime import datetime, timezone

import pytest
from fastapi import HTTPException

from app.core.config import settings
from app.modules.captures.analysis_engine import build_analysis_payload
from app.modules.captures.models import SkinCapture
from app.modules.users.models import User


def test_analysis_rejects_when_ai_service_disabled(monkeypatch):
    monkeypatch.setattr(settings, 'ai_service_enabled', False)

    user = User(
        id='u1',
        email='demo@example.com',
        full_name='Demo User',
        skin_type='combination',
        skin_concerns=['acne'],
    )
    capture = SkinCapture(
        id='c1',
        user_id='u1',
        image_url='missing-image.jpg',
        captured_at=datetime.now(timezone.utc),
        lighting_score=80,
        focus_score=82,
        angle_score=84,
    )

    with pytest.raises(HTTPException) as exc:
        build_analysis_payload(capture, user)

    assert exc.value.status_code == 503
    assert 'AI service is disabled' in exc.value.detail
