"""Full-stack PostgreSQL integration tests.
Requires the Docker stack to be running: docker compose up
Runs against http://localhost:5173 (nginx proxy -> backend -> postgres).
Skip automatically when stack is not reachable.
"""

from __future__ import annotations

import os

import httpx
import pytest

BASE = os.environ.get('INTEGRATION_BASE_URL', 'http://localhost:5173/api/v1')
TIMEOUT = 30


def _stack_reachable() -> bool:
    try:
        r = httpx.get(f'{BASE.rstrip("/api/v1")}/health/live', timeout=5)
        return r.status_code == 200
    except Exception:
        return False


pytestmark = pytest.mark.skipif(
    not _stack_reachable(),
    reason="Docker stack not reachable — start with 'docker compose up'",
)

UNIQUE_EMAIL = f'inttest_{os.getpid()}@skinsunny.app'
_JPEG_BYTES = b'\xff\xd8\xff\xe0' + b'\x00' * 64


# ── helpers ───────────────────────────────────────────────────────────────────


def _register(email: str, password: str = 'IntTest1!') -> dict:
    r = httpx.post(
        f'{BASE}/auth/register',
        json={
            'email': email,
            'password': password,
            'full_name': 'Integration Tester',
        },
        timeout=TIMEOUT,
    )
    assert r.status_code == 200, f'register failed: {r.text}'
    return r.json()


def _login(email: str, password: str = 'IntTest1!') -> str:
    r = httpx.post(
        f'{BASE}/auth/login',
        json={'email': email, 'password': password},
        timeout=TIMEOUT,
    )
    assert r.status_code == 200, f'login failed: {r.text}'
    return r.json()['access_token']


def _headers(token: str) -> dict:
    return {'Authorization': f'Bearer {token}'}


# ── tests ─────────────────────────────────────────────────────────────────────


def test_register_and_login_via_proxy() -> None:
    """Register a new user through the nginx proxy and verify JWT is returned."""
    reg = _register(UNIQUE_EMAIL)
    assert 'access_token' in reg or reg.get('user_id'), (
        f'unexpected register response: {reg}'
    )

    token = _login(UNIQUE_EMAIL)
    assert len(token) > 20


def test_me_endpoint_returns_user() -> None:
    """Authenticated /users/me returns the correct user record."""
    token = _login(UNIQUE_EMAIL)
    r = httpx.get(f'{BASE}/users/me', headers=_headers(token), timeout=TIMEOUT)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data['email'] == UNIQUE_EMAIL


def test_demo_account_exists_in_postgres() -> None:
    """Seed should have created demo@skinsunny.app in PostgreSQL."""
    token = _login('demo@skinsunny.app', os.environ['DEMO_PASSWORD'])
    assert len(token) > 20


def test_dashboard_returns_expected_shape() -> None:
    """Dashboard endpoint returns streak_days, user, latest_analysis fields."""
    token = _login(UNIQUE_EMAIL)
    r = httpx.get(
        f'{BASE}/dashboard/home', headers=_headers(token), timeout=TIMEOUT
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert 'streak_days' in data
    assert 'user' in data
    assert 'latest_analysis' in data


def test_capture_upload_analyze_and_dashboard_reflects_result() -> None:
    """Upload a photo, analyze it, then verify dashboard shows a score."""
    token = _login(UNIQUE_EMAIL)
    hdrs = _headers(token)

    # Upload
    r = httpx.post(
        f'{BASE}/captures/upload',
        headers=hdrs,
        files={'file': ('face.jpg', _JPEG_BYTES, 'image/jpeg')},
        timeout=TIMEOUT,
    )
    assert r.status_code == 200, f'upload failed: {r.text}'
    capture_id = r.json()['id']

    # Analyze
    r = httpx.post(
        f'{BASE}/captures/{capture_id}/analyze', headers=hdrs, timeout=TIMEOUT
    )
    assert r.status_code == 200, f'analyze failed: {r.text}'
    analysis = r.json()
    assert analysis['overall_score'] >= 0
    assert 'ai_summary' in analysis
    assert 'acne_score' in analysis

    # Dashboard reflects analysis
    r = httpx.get(f'{BASE}/dashboard/home', headers=hdrs, timeout=TIMEOUT)
    assert r.status_code == 200
    dash = r.json()
    assert dash['latest_analysis'] is not None
    assert dash['latest_analysis']['overall_score'] >= 0


def test_routine_list_and_active_routine() -> None:
    """Routines endpoint is accessible and returns expected structure."""
    token = _login(UNIQUE_EMAIL)
    r = httpx.get(
        f'{BASE}/routines/active', headers=_headers(token), timeout=TIMEOUT
    )
    # 404 is acceptable (no routine created yet) — just verify it's not a server error
    assert r.status_code in (200, 404), r.text


def test_invalid_login_returns_401() -> None:
    """Wrong password returns 401, not 500."""
    r = httpx.post(
        f'{BASE}/auth/login',
        json={
            'email': UNIQUE_EMAIL,
            'password': 'WrongPass999!',
        },
        timeout=TIMEOUT,
    )
    assert r.status_code == 401


def test_upload_rejects_non_image() -> None:
    """Uploading a text file as image returns 400."""
    token = _login(UNIQUE_EMAIL)
    r = httpx.post(
        f'{BASE}/captures/upload',
        headers=_headers(token),
        files={'file': ('malicious.jpg', b'not an image at all', 'image/jpeg')},
        timeout=TIMEOUT,
    )
    assert r.status_code == 400


def test_riff_non_webp_rejected() -> None:
    """A RIFF file that is NOT WEBP (e.g. WAV) must be rejected (C4 fix)."""
    token = _login(UNIQUE_EMAIL)
    wav_bytes = (
        b'RIFF\x24\x00\x00\x00WAVE' + b'\x00' * 20
    )  # valid RIFF, wrong subtype
    r = httpx.post(
        f'{BASE}/captures/upload',
        headers=_headers(token),
        files={'file': ('trick.webp', wav_bytes, 'image/webp')},
        timeout=TIMEOUT,
    )
    assert r.status_code == 400, f'RIFF non-WEBP should be rejected: {r.text}'
