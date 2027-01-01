"""Add multiple skin types to users.

Revision ID: 0005_add_user_skin_types
Revises: 0004_routine_step_notes
Create Date: 2026-06-11 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = '0005_add_user_skin_types'
down_revision = '0004_routine_step_notes'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('skin_types', sa.JSON(), nullable=False, server_default='[]'))


def downgrade() -> None:
    op.drop_column('users', 'skin_types')
