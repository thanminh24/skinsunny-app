"""Add drug_form to products and dosage_text to product_ingredients.

Revision ID: 0009_drug_form_dosage
Revises: 0008_admin_access_events
Create Date: 2026-06-25
"""

from alembic import op
import sqlalchemy as sa

revision = '0009_drug_form_dosage'
down_revision = '0008_admin_access_events'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('products', sa.Column('drug_form', sa.String(100), nullable=True))
    op.add_column('product_ingredients', sa.Column('dosage_text', sa.String(100), nullable=True))


def downgrade() -> None:
    op.drop_column('product_ingredients', 'dosage_text')
    op.drop_column('products', 'drug_form')
