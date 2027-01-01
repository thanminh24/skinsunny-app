"""Add MACS composite skin indices to skin_analyses.

Revision ID: 0006_add_macs_composite_indices
Revises: 0005_add_user_skin_types
Create Date: 2026-06-15
"""

from alembic import op
import sqlalchemy as sa

revision = '0006_add_macs_composite_indices'
down_revision = '0005_add_user_skin_types'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('skin_analyses', sa.Column('barrier_index',     sa.Integer(), nullable=True))
    op.add_column('skin_analyses', sa.Column('glow_index',        sa.Integer(), nullable=True))
    op.add_column('skin_analyses', sa.Column('smoothness_index',  sa.Integer(), nullable=True))
    op.add_column('skin_analyses', sa.Column('recovery_capacity', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('skin_analyses', 'recovery_capacity')
    op.drop_column('skin_analyses', 'smoothness_index')
    op.drop_column('skin_analyses', 'glow_index')
    op.drop_column('skin_analyses', 'barrier_index')
