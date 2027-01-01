#!/usr/bin/env python3
"""Inject a 1-year active Pro subscription for demo@skinsunny.app.

Usage (from project root):
    python3 backend/scripts/seed-demo-pro-subscription.py

Reads DATABASE_URL from backend/.env (or environment). Falls back to running
SQL directly via `docker exec` when the DB port is not exposed to the host.
Safe to re-run — skips insert if an active Pro sub already exists.
"""

from __future__ import annotations

import os
import subprocess
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

# ---------------------------------------------------------------------------
# Load .env from backend/.env if not already set
# ---------------------------------------------------------------------------
_env_path = Path(__file__).resolve().parents[1] / '.env'
if _env_path.exists():
    for line in _env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, _, value = line.partition('=')
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))

DATABASE_URL = os.environ.get('DATABASE_URL', '')
DEMO_EMAIL = 'demo@skinsunny.app'

DOCKER_CONTAINER = os.environ.get('DB_DOCKER_CONTAINER', 'skinsunny-db-1')
DOCKER_DB_USER = os.environ.get('POSTGRES_USER', 'skinsunny')
DOCKER_DB_NAME = os.environ.get('POSTGRES_DB', 'skinsunny')


def _run_via_docker(sql: str) -> str:
    """Run SQL through docker exec and return stdout."""
    result = subprocess.run(
        [
            'docker',
            'exec',
            DOCKER_CONTAINER,
            'psql',
            '-U',
            DOCKER_DB_USER,
            '-d',
            DOCKER_DB_NAME,
            '-t',
            '-c',
            sql,
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        sys.exit(f'ERROR (docker exec): {result.stderr.strip()}')
    return result.stdout.strip()


def _try_psycopg2(database_url: str):
    """Attempt direct psycopg2 connection; return conn or None."""
    try:
        import psycopg2

        conn = psycopg2.connect(database_url)
        return conn
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Decide connection mode: direct psycopg2 vs docker exec
# ---------------------------------------------------------------------------
conn = _try_psycopg2(DATABASE_URL) if DATABASE_URL else None
use_docker = conn is None

if use_docker:
    # Verify docker container is reachable
    check = subprocess.run(
        [
            'docker',
            'exec',
            DOCKER_CONTAINER,
            'psql',
            '-U',
            DOCKER_DB_USER,
            '-d',
            DOCKER_DB_NAME,
            '-c',
            'SELECT 1;',
        ],
        capture_output=True,
    )
    if check.returncode != 0:
        sys.exit(
            f'ERROR: Cannot connect to DB directly (no host port) and docker container '
            f"'{DOCKER_CONTAINER}' is not reachable either.\n"
            f'Set DB_DOCKER_CONTAINER env var if your container has a different name.'
        )
    print(
        f'INFO: Using docker exec ({DOCKER_CONTAINER}) — DB port not exposed to host.'
    )


def fetch_one(sql: str):
    if use_docker:
        out = _run_via_docker(sql)
        return out.split('|')[0].strip() if out else None
    cur = conn.cursor()
    cur.execute(sql)
    row = cur.fetchone()
    return row[0] if row else None


def execute(sql: str, commit: bool = False):
    if use_docker:
        _run_via_docker(sql)
        return
    cur = conn.cursor()
    cur.execute(sql)
    if commit:
        conn.commit()


# ---------------------------------------------------------------------------
# Resolve demo user id
# ---------------------------------------------------------------------------
user_id = fetch_one(f"SELECT id FROM users WHERE email = '{DEMO_EMAIL}'")
if not user_id:
    sys.exit(f"ERROR: User '{DEMO_EMAIL}' not found in database.")

# Check for existing active Pro sub
existing_id = fetch_one(
    f"SELECT id FROM subscriptions WHERE user_id = '{user_id}' AND plan_type = 'pro' AND status = 'active'"
)
if existing_id:
    existing_exp = fetch_one(
        f"SELECT expires_at FROM subscriptions WHERE id = '{existing_id}'"
    )
    print(
        f'SKIP: Active Pro subscription already exists (id={existing_id}, expires={existing_exp}).'
    )
    if conn:
        conn.close()
    sys.exit(0)

# Expire any lingering trial
execute(
    f"UPDATE subscriptions SET status = 'expired' WHERE user_id = '{user_id}' AND plan_type = 'trial' AND status != 'expired'",
    commit=True,
)

now = datetime.now(timezone.utc)
expires_at = now + timedelta(days=365)
new_id = str(uuid.uuid4())

execute(
    f"""
    INSERT INTO subscriptions
        (id, user_id, plan_type, price_vnd, billing_cycle, status,
         started_at, expires_at, auto_renew, payment_method, created_at, updated_at)
    VALUES (
        '{new_id}',
        '{user_id}',
        'pro', 0, '1year', 'active',
        '{now.isoformat()}',
        '{expires_at.isoformat()}',
        false, NULL,
        '{now.isoformat()}',
        '{now.isoformat()}'
    )
    """,
    commit=True,
)

if conn:
    conn.close()

print(f'OK : Pro subscription created for {DEMO_EMAIL}')
print(f'     started_at : {now.date()}')
print(f'     expires_at : {expires_at.date()}')
