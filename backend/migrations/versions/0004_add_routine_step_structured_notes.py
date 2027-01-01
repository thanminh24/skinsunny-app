"""Add structured routine step notes.

Revision ID: 0004_routine_step_notes
Revises: 0003_add_skincare_experience
Create Date: 2026-05-22 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = '0004_routine_step_notes'
down_revision = '0003_add_skincare_experience'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('routine_steps', sa.Column('frequency_note', sa.Text(), nullable=True))
    op.add_column('routine_steps', sa.Column('caution_note', sa.Text(), nullable=True))
    op.add_column('routine_steps', sa.Column('product_note', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('routine_steps', 'product_note')
    op.drop_column('routine_steps', 'caution_note')
    op.drop_column('routine_steps', 'frequency_note')
