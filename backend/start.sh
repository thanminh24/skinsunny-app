#!/bin/bash
set -e

# ── root → appuser re-exec ────────────────────────────────────────────────────
# On a fresh named volume, Docker mounts it as root. Fix ownership then re-exec
# as appuser so the app never runs as root.
if [ "$(id -u)" = "0" ]; then
    chown -R appuser:appuser /app/var/ 2>/dev/null || true
    exec su appuser -s /bin/bash "$0" "$@"
fi

# ── required env var validation ───────────────────────────────────────────────
# Fail fast with a clear message before any DB connection attempt.
# A missing/wrong DATABASE_URL otherwise produces a SQLAlchemy traceback
# that may expose credentials in logs.
: "${DATABASE_URL:?ERROR: DATABASE_URL must be set (check backend/.env)}"
: "${SECRET_KEY:?ERROR: SECRET_KEY must be set (check backend/.env)}"

# ── database readiness probe ──────────────────────────────────────────────────
# Docker Compose `depends_on: db: condition: service_healthy` handles this for
# `docker compose up`, but bare `./start.sh` runs have no such protection.
echo "Waiting for database..."
for i in $(seq 1 30); do
    if python -c "
import os, sys
try:
    import psycopg2
    psycopg2.connect(os.environ['DATABASE_URL'], connect_timeout=5).close()
    sys.exit(0)
except Exception as e:
    sys.exit(1)
" 2>/dev/null; then
        echo "Database ready."
        break
    fi
    if [ "$i" = "30" ]; then
        echo "ERROR: Database not reachable after 30 seconds. Check DATABASE_URL and db container health."
        exit 1
    fi
    sleep 1
done

# ── check whether alembic_version table exists ─────────────────────────────────
KNOWN_OLD_HEAD="f4a5b6c7d8e9"

set +e
AV_EXISTS=$(python -c "
import os, sys
try:
    import psycopg2
    conn = psycopg2.connect(os.environ['DATABASE_URL'], connect_timeout=5)
    cur = conn.cursor()
    cur.execute(\"SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='alembic_version';\")
    print('yes' if cur.fetchone() else 'no')
    conn.close()
except Exception as e:
    import traceback
    traceback.print_exc()
    sys.exit(1)
" 2>/tmp/av_stderr)
AV_EXISTS_EXIT=$?
set -e

if [ $AV_EXISTS_EXIT -ne 0 ]; then
    echo "ERROR: Could not query alembic_version table existence."
    echo "       Check DATABASE_URL and database connectivity."
    echo "       Detail:"
    cat /tmp/av_stderr >&2
    exit 1
fi

# Sanity-check: the only valid outputs are "yes" and "no"
if [ "$AV_EXISTS" != "yes" ] && [ "$AV_EXISTS" != "no" ]; then
    echo "ERROR: Unexpected output from alembic_version existence check: '$AV_EXISTS'"
    echo "       This indicates a Python/psycopg2 version incompatibility or unexpected output."
    exit 1
fi

if [ "$AV_EXISTS" = "yes" ]; then
    # ── validate alembic_version row count ────────────────────────────────────
    # Must be exactly 1. Zero = corrupt/reset (DuplicateTable on upgrade).
    # More than 1 = branched residue (ambiguous, cannot reason safely).
    set +e
    AV_ROW_COUNT=$(python -c "
import os, sys
try:
    import psycopg2
    conn = psycopg2.connect(os.environ['DATABASE_URL'], connect_timeout=5)
    cur = conn.cursor()
    cur.execute('SELECT COUNT(*) FROM alembic_version;')
    print(cur.fetchone()[0])
    conn.close()
except Exception as e:
    import traceback
    traceback.print_exc()
    sys.exit(1)
" 2>/tmp/av_row_stderr)
    AV_ROW_EXIT=$?
    set -e

    if [ $AV_ROW_EXIT -ne 0 ]; then
        echo "ERROR: Could not count alembic_version rows. Check DATABASE_URL."
        cat /tmp/av_row_stderr >&2
        exit 1
    fi

    if [ "$AV_ROW_COUNT" != "1" ]; then
        echo "============================================"
        echo "ERROR: alembic_version table has $AV_ROW_COUNT row(s) — expected exactly 1."
        echo ""
        if [ "$AV_ROW_COUNT" = "0" ]; then
            echo "       The table exists but is empty. The DB is in a corrupt/partial state."
            echo "       The schema version cannot be determined."
            echo ""
            echo "       Recovery options (choose one):"
            echo "       1. Wipe volume (DESTROYS ALL DATA):"
            echo "          docker compose down -v && docker compose up --build"
            echo ""
            echo "       2. Manual stamp (safe only if schema is known-good):"
            echo "          docker compose exec db psql -U skinsunny -d skinsunny \\"
            echo "            -c \"INSERT INTO alembic_version VALUES ('0001_consolidated');\""
            echo "          docker compose restart backend"
        else
            echo "       The table has $AV_ROW_COUNT rows. This indicates a branched migration history"
            echo "       was only partially cleaned up."
            echo ""
            echo "       Recovery options (choose one):"
            echo "       1. Wipe volume (DESTROYS ALL DATA):"
            echo "          docker compose down -v && docker compose up --build"
            echo ""
            echo "       2. Manual cleanup (safe only if you know which revision is correct):"
            echo "          docker compose exec db psql -U skinsunny -d skinsunny \\"
            echo "            -c \"DELETE FROM alembic_version;\""
            echo "          docker compose exec db psql -U skinsunny -d skinsunny \\"
            echo "            -c \"INSERT INTO alembic_version VALUES ('0001_consolidated');\""
            echo "          docker compose restart backend"
        fi
        echo "============================================"
        exit 1
    fi

    # ── stale revision detection (post migration-squash recovery) ────────────
    # After a migration squash, the old revision ID no longer exists in migration
    # files and `alembic upgrade head` would refuse. We only auto-stamp if the DB
    # is at EXACTLY the known pre-squash head (schema is provably correct).
    # Any other unknown revision means the DB is in a partial state — stamping
    # would skip DDL and corrupt the schema, so we fail loudly instead.
    set +e
    CURRENT_REV_OUTPUT=$(alembic current 2>/tmp/ac_stderr)
    ALEMBIC_CURRENT_EXIT=$?
    set -e

    if [ $ALEMBIC_CURRENT_EXIT -ne 0 ] || echo "$CURRENT_REV_OUTPUT" | grep -qiE "can.t locate revision|no such revision"; then
        # alembic errors go to stderr, not stdout — query the DB directly for the actual revision
        DB_REV=$(python -c "
import os, sys
try:
    import psycopg2
    conn = psycopg2.connect(os.environ['DATABASE_URL'], connect_timeout=5)
    cur = conn.cursor()
    cur.execute('SELECT version_num FROM alembic_version LIMIT 1;')
    row = cur.fetchone()
    print(row[0].strip() if row else '')
    conn.close()
except Exception:
    print('')
" 2>/dev/null)
        if [ "$DB_REV" = "$KNOWN_OLD_HEAD" ]; then
            echo "INFO: DB is at pre-squash head '$KNOWN_OLD_HEAD'. Verifying schema fingerprint..."

            # ── schema fingerprint verification ──────────────────────────────
            # Only reached when DB is at the known pre-squash head.
            # Verify all 27 expected tables and 2 key constraints before trusting the
            # revision pointer enough to stamp. This prevents auto-stamp from masking
            # a genuinely corrupt or partial-DDL database.
            set +e
            FINGERPRINT=$(PYTHONUNBUFFERED=1 python -c "
import os, sys

EXPECTED_TABLES = {
    'users', 'auth_accounts', 'otp_verifications', 'password_reset_tokens',
    'user_preferences', 'skin_captures', 'skin_analyses', 'skin_metrics_history',
    'routines', 'routine_steps', 'routine_step_completions',
    'skin_conditions', 'condition_routine_steps', 'user_routine_plans',
    'products', 'ingredients', 'product_ingredients', 'ingredient_conflicts',
    'product_scan_logs', 'user_product_favorites',
    'ai_chat_sessions', 'ai_chat_messages',
    'subscriptions', 'subscription_payments', 'payos_webhook_log',
    'notification_logs', 'survey_responses',
}

try:
    import psycopg2
    conn = psycopg2.connect(os.environ['DATABASE_URL'], connect_timeout=5)
    cur = conn.cursor()

    # ── table set check ───────────────────────────────────────────────────────
    cur.execute(\"\"\"
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name <> 'alembic_version'
    \"\"\")
    actual = {row[0] for row in cur.fetchall()}
    missing = EXPECTED_TABLES - actual
    extra   = actual - EXPECTED_TABLES
    if missing:
        print(f'FAIL:missing tables: {sorted(missing)}')
        sys.stdout.flush()
        sys.exit(1)
    if extra:
        print(f'FAIL:unexpected tables: {sorted(extra)}')
        sys.stdout.flush()
        sys.exit(1)

    # ── skin_analyses unique constraint ───────────────────────────────────────
    # uq_skin_analyses_capture_id is a named UNIQUE CONSTRAINT → pg_constraint
    cur.execute(\"SELECT 1 FROM pg_constraint WHERE conname = 'uq_skin_analyses_capture_id'\")
    if not cur.fetchone():
        print('FAIL:missing constraint uq_skin_analyses_capture_id')
        sys.stdout.flush()
        sys.exit(1)

    # ── payos_webhook_log order_code uniqueness ───────────────────────────────
    # The model uses unique=True on the column (not UniqueConstraint), which
    # creates a UNIQUE INDEX rather than a named constraint. We must verify:
    #   (a) the index is UNIQUE (indisunique = true)
    #   (b) the index covers ONLY order_code (single-column)
    #   (c) version-safe: no indnkeyatts (PG 11+), use unnest(indkey) instead
    cur.execute(\"\"\"
        SELECT 1
        FROM pg_index i
        JOIN pg_class idx ON idx.oid = i.indexrelid
        JOIN pg_class tbl ON tbl.oid = i.indrelid
        WHERE tbl.relname = 'payos_webhook_log'
          AND i.indisunique = true
          AND (
            SELECT COUNT(*) FROM (
                SELECT unnest(i.indkey::int[])
            ) k(n) WHERE n > 0
          ) = 1
          AND EXISTS (
              SELECT 1 FROM pg_attribute a
              WHERE a.attrelid = tbl.oid
                AND a.attname = 'order_code'
                AND a.attnum = ANY(i.indkey::int[])
          )
    \"\"\")
    has_unique_index = cur.fetchone() is not None

    # Also accept a single-column unique CONSTRAINT on order_code
    cur.execute(\"\"\"
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
        WHERE t.relname = 'payos_webhook_log'
          AND c.contype = 'u'
          AND array_length(c.conkey, 1) = 1
          AND a.attname = 'order_code'
    \"\"\")
    has_unique_constraint = cur.fetchone() is not None

    if not (has_unique_index or has_unique_constraint):
        print('FAIL:payos_webhook_log.order_code has no single-column UNIQUE index or constraint')
        sys.stdout.flush()
        sys.exit(1)

    print('OK')
    sys.stdout.flush()
    conn.close()

except Exception as e:
    import traceback
    traceback.print_exc(file=sys.stderr)
    print(f'FAIL:{e}')
    sys.stdout.flush()
    sys.exit(1)
" 2>/tmp/fp_stderr)
            FINGERPRINT_EXIT=$?
            set -e

            if [ $FINGERPRINT_EXIT -ne 0 ] || [ "$FINGERPRINT" != "OK" ]; then
                echo "============================================"
                echo "ERROR: Schema fingerprint check failed."
                if [ -n "$FINGERPRINT" ] && [ "$FINGERPRINT" != "OK" ]; then
                    echo "       Reason: $FINGERPRINT"
                else
                    echo "       Reason: (Python exited without output — see detail below)"
                fi
                echo ""
                echo "       DB schema does not match the expected pre-squash state."
                echo "       Cannot auto-stamp — DDL may be missing or wrong."
                echo ""
                echo "       Recovery: restore from backup or wipe volume:"
                echo "         docker compose down -v && docker compose up --build"
                echo "============================================"
                if [ -s /tmp/fp_stderr ]; then
                    echo "--- Python detail ---"
                    cat /tmp/fp_stderr >&2
                fi
                exit 1
            fi
            echo "INFO: Schema fingerprint verified. Stamping to consolidated head..."
            alembic stamp head
        else
            echo "============================================"
            echo "ERROR: alembic_version contains an unknown revision: '$DB_REV'"
            echo "       This is NOT the expected pre-squash head '$KNOWN_OLD_HEAD'."
            echo "       Cannot auto-stamp — DB may be at a partial/incomplete state."
            echo ""
            echo "       Manual action required:"
            echo "       1. If this DB can be wiped: docker compose down -v && docker compose up --build"
            echo "       2. If data must be preserved: restore from backup, or contact the dev team."
            echo "============================================"
            exit 1
        fi
    fi
fi

# ── branched migration history check ─────────────────────────────────────────
# Two migrations with the same down_revision creates a fork that alembic
# refuses to upgrade. Catch it before attempting upgrade so the error
# message points to the fix clearly.
# Capture stdout only — stderr goes to temp file so it cannot inflate the
# count while still being visible on failure.
set +e
ALEMBIC_HEADS_OUTPUT=$(alembic heads 2>/tmp/ah_stderr)
ALEMBIC_HEADS_EXIT=$?
set -e

if [ $ALEMBIC_HEADS_EXIT -ne 0 ]; then
    echo "============================================"
    echo "ERROR: 'alembic heads' failed. Migration history may be corrupt or DB unreachable."
    echo "       Detail:"
    cat /tmp/ah_stderr >&2
    echo "============================================"
    exit 1
fi

# Count on stdout only. awk exits 0 even when count is 0, so set -e is not
# involved in the normal zero-head case.
HEAD_COUNT=$(printf '%s\n' "$ALEMBIC_HEADS_OUTPUT" | awk '/\(head\)/ {count++} END {print count + 0}')

if [ "$HEAD_COUNT" -eq "0" ]; then
    echo "============================================"
    echo "ERROR: No Alembic heads detected."
    echo "       The backend image has no migration files, or all migrations were deleted."
    echo ""
    echo "Fix on dev machine:"
    echo "  Verify that backend/migrations/versions/ contains at least one migration file."
    echo "  Run: alembic heads"
    echo "  If empty: restore migration files from git, then rebuild."
    echo "  git add migrations/versions/ && git commit && git push"
    echo "  docker compose build backend && docker compose up backend"
    echo "============================================"
    exit 1
fi

if [ "$HEAD_COUNT" -gt "1" ]; then
    echo "============================================"
    echo "ERROR: Multiple Alembic heads detected ($HEAD_COUNT)."
    echo "The migration history is branched — two migrations share the same down_revision."
    echo ""
    echo "Current heads:"
    echo "$ALEMBIC_HEADS_OUTPUT"
    echo ""
    echo "Fix on dev machine:"
    echo "  alembic merge heads -m 'merge_heads'"
    echo "  git add migrations/versions/ && git commit && git push"
    echo "  docker compose build backend && docker compose up backend"
    echo "============================================"
    exit 1
fi

# ── apply pending migrations ──────────────────────────────────────────────────
echo "Running alembic upgrade head..."
alembic upgrade head
echo "Migrations complete."

# ── model/migration drift detection ──────────────────────────────────────────
# alembic check detects missing/extra columns and tables.
# It does NOT detect missing indexes or FK constraints — those require
# manual verification (see phase-05 end-to-end verification tests).
echo "Checking for model/migration drift..."
set +e
alembic check 2>/tmp/alembic_check_stderr
ALEMBIC_CHECK_EXIT=$?
set -e

if [ $ALEMBIC_CHECK_EXIT -ne 0 ]; then
    # Print the real Alembic stderr first so the operator sees the actual error
    # (could be a DB connection error, not necessarily a drift issue)
    if [ -s /tmp/alembic_check_stderr ]; then
        echo "--- alembic check output ---"
        cat /tmp/alembic_check_stderr >&2
        echo "----------------------------"
    fi
    echo "============================================"
    echo "ERROR: 'alembic check' failed."
    echo ""
    echo "If the above shows a DB connection error:"
    echo "  The database became unreachable after migrations completed."
    echo "  Check DB health and restart: docker compose restart backend"
    echo ""
    echo "If the above shows model/schema drift:"
    echo "  A SQLAlchemy model has changes not covered by a migration."
    echo "  Fix on dev machine:"
    echo "    alembic revision --autogenerate -m 'describe_change'"
    echo "    git add migrations/versions/ && git commit && git push"
    echo "    Then rebuild and redeploy."
    echo "============================================"
    exit 1
fi
echo "Schema in sync."

# ── load reference data ────────────────────────────────────────────────────────────
echo "Seeding..."
python -m app.seed

# ── start application ─────────────────────────────────────────────────────────
echo "Starting uvicorn..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
