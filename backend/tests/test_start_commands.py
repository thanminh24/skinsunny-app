"""Runs the start commands the way the server does, each on its own."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
PREPARE = 'from app.database.init_db import init_db; init_db()'
ADD_USER = (
    'from app.database.init_db import init_db; '
    'from app.core.db import SessionLocal; '
    'from app.modules.users.models import User; '
    'db = SessionLocal(); '
    'db.add(User(full_name="O", email="o@test.local", is_email_verified=True));'
    'db.commit()'
)


def _run(tmp_path: Path, *arguments: str) -> str:
    """Runs Python on a fresh database file and returns what it printed."""
    environment = {
        **os.environ,
        'DATABASE_URL': f'sqlite:///{tmp_path}/start.db',
        'DEMO_ACCOUNTS_ENABLED': 'true',
        'DEMO_PASSWORD': 'a-test-password',
    }
    result = subprocess.run(
        [sys.executable, *arguments],
        cwd=BACKEND,
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    return result.stdout


def test_seed_runs_on_its_own(tmp_path) -> None:
    _run(tmp_path, '-c', PREPARE)
    _run(tmp_path, '-m', 'app.seed')


def test_make_admin_runs_on_its_own(tmp_path) -> None:
    _run(tmp_path, '-c', PREPARE)
    _run(tmp_path, '-c', ADD_USER)
    printed = _run(tmp_path, '-m', 'app.make_admin', 'o@test.local')
    assert 'is now an admin' in printed
