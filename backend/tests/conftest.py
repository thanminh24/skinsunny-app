from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Force SQLite for unit tests so no running PostgreSQL is required.
# Must be set BEFORE any app module is imported (pydantic-settings reads env on first import).
# Drop any stale sqlite file from a previous run. init_db() uses create_all and never
# alters existing tables, so a leftover DB missing newer columns triggers false failures.
# Absolute path so the engine and this cleanup point at the same file regardless of CWD.
_TEST_DB_PATH = ROOT / 'test_smoke.db'
_TEST_DB_PATH.unlink(missing_ok=True)
os.environ['DATABASE_URL'] = f'sqlite:///{_TEST_DB_PATH}'
os.environ.setdefault('APP_ENV', 'testing')
os.environ['OPENROUTER_ENABLED'] = 'false'
os.environ['DEMO_ACCOUNTS_ENABLED'] = 'true'
os.environ['DEMO_PASSWORD'] = 'Password123!'
os.environ['VLM_OCR_PROVIDER'] = 'mock'


@pytest.fixture(autouse=True)
def _mock_external_payment_links(monkeypatch):
    from app.modules.billing import subscription_manager

    def _create_payment_link(**kwargs):
        return ('https://payos.test/checkout', f'mock-{kwargs["order_code"]}')

    monkeypatch.setattr(
        subscription_manager, 'create_payment_link', _create_payment_link
    )
