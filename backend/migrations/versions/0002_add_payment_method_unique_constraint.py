"""0002_payment_method_unique

Revision ID: 0002_payment_method_unique
Revises: 0001_consolidated
Create Date: 2026-05-17 00:00:00.000000

Partial unique index on subscriptions.payment_method scoped to
pending_payment and active rows. Cancelled/expired subscriptions are
excluded so their order codes can be reused — matching the application-level
collision check in subscription_manager.py.

Pre-migration safety: the upgrade() checks for conflicting rows automatically
and raises a readable error before attempting index creation.
"""
from alembic import op
from sqlalchemy import text


revision = '0002_payment_method_unique'
down_revision = '0001_consolidated'
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    dupes = conn.execute(text(
        "SELECT payment_method FROM subscriptions "
        "WHERE payment_method IS NOT NULL "
        "  AND status IN ('pending_payment', 'active') "
        "GROUP BY payment_method HAVING COUNT(*) > 1"
    )).fetchall()
    if dupes:
        codes = [r[0] for r in dupes]
        raise RuntimeError(
            f"Cannot create unique index: duplicate active/pending payment_method values found: {codes}. "
            "Cancel the duplicate pending subscriptions before running this migration."
        )
    op.create_index(
        'uq_subscriptions_payment_method_nonnull',
        'subscriptions',
        ['payment_method'],
        unique=True,
        postgresql_where="payment_method IS NOT NULL AND status IN ('pending_payment', 'active')",
    )


def downgrade() -> None:
    op.drop_index('uq_subscriptions_payment_method_nonnull', table_name='subscriptions')
