"""Replace date_of_birth (Date) with age (Integer) on users table.

Revision ID: 0007_replace_date_of_birth_with_age
Revises: 0006_add_macs_composite_indices
Create Date: 2026-06-18
"""

from alembic import op
import sqlalchemy as sa

revision = '0007_dob_to_age'
down_revision = '0006_add_macs_composite_indices'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('age', sa.Integer(), nullable=True))
    op.drop_column('users', 'date_of_birth')


def downgrade() -> None:
    op.add_column('users', sa.Column('date_of_birth', sa.Date(), nullable=True))
    op.drop_column('users', 'age')
