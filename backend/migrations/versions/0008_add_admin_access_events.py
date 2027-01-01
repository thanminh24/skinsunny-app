"""Add admin access events.

Revision ID: 0008_admin_access_events
Revises: 0007_dob_to_age
Create Date: 2026-06-20
"""

from datetime import datetime, timezone

from alembic import op
import sqlalchemy as sa

revision = '0008_admin_access_events'
down_revision = '0007_dob_to_age'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'admin_access_events',
        sa.Column('user_id', sa.String(length=36), nullable=True),
        sa.Column('method', sa.String(length=10), nullable=False),
        sa.Column('path', sa.String(length=500), nullable=False),
        sa.Column('status_code', sa.Integer(), nullable=False),
        sa.Column('count_value', sa.Integer(), server_default='1', nullable=False),
        sa.Column('client_hash', sa.String(length=64), nullable=True),
        sa.Column('user_agent', sa.String(length=255), nullable=True),
        sa.Column('occurred_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_admin_access_events_occurred_at'), 'admin_access_events', ['occurred_at'], unique=False)
    op.create_index(op.f('ix_admin_access_events_path'), 'admin_access_events', ['path'], unique=False)
    op.create_index(op.f('ix_admin_access_events_status_code'), 'admin_access_events', ['status_code'], unique=False)
    op.create_index(op.f('ix_admin_access_events_user_id'), 'admin_access_events', ['user_id'], unique=False)
    access_events = sa.table(
        'admin_access_events',
        sa.column('user_id', sa.String),
        sa.column('method', sa.String),
        sa.column('path', sa.String),
        sa.column('status_code', sa.Integer),
        sa.column('count_value', sa.Integer),
        sa.column('client_hash', sa.String),
        sa.column('user_agent', sa.String),
        sa.column('occurred_at', sa.DateTime(timezone=True)),
        sa.column('id', sa.String),
    )
    op.bulk_insert(
        access_events,
        [
            {
                'user_id': None,
                'method': 'BASELINE',
                'path': 'baseline:pre-tracking-total-access',
                'status_code': 200,
                'count_value': 2170,
                'client_hash': None,
                'user_agent': None,
                'occurred_at': datetime(2026, 6, 20, tzinfo=timezone.utc),
                'id': 'admin-access-baseline-2170',
            }
        ],
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_admin_access_events_user_id'), table_name='admin_access_events')
    op.drop_index(op.f('ix_admin_access_events_status_code'), table_name='admin_access_events')
    op.drop_index(op.f('ix_admin_access_events_path'), table_name='admin_access_events')
    op.drop_index(op.f('ix_admin_access_events_occurred_at'), table_name='admin_access_events')
    op.drop_table('admin_access_events')
