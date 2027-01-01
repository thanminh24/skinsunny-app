"""0003_add_skincare_experience

Revision ID: 0003_add_skincare_experience
Revises: 0002_payment_method_unique
Create Date: 2026-05-17 00:00:00.000000

Add nullable skincare_experience VARCHAR(20) column to users table.
Null on existing rows with no server_default — zero downtime.
Valid values enforced at application layer: beginner, intermediate, expert.
"""
from alembic import op
import sqlalchemy as sa


revision = '0003_add_skincare_experience'
down_revision = '0002_payment_method_unique'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("skincare_experience", sa.String(20), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "skincare_experience")
