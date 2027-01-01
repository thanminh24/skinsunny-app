"""Add per-user product ownership and scoped barcode uniqueness.

Revision ID: 0010_product_owner_barcode
Revises: 0009_drug_form_dosage
Create Date: 2026-06-28
"""

from alembic import op
import sqlalchemy as sa

revision = '0010_product_owner_barcode'
down_revision = '0009_drug_form_dosage'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('products', sa.Column('owner_user_id', sa.String(length=36), nullable=True))

    op.execute(
        """
        UPDATE products AS p
        SET owner_user_id = (
            SELECT psl.user_id
            FROM product_scan_logs AS psl
            WHERE psl.product_id = p.id
            ORDER BY psl.created_at ASC
            LIMIT 1
        )
        WHERE owner_user_id IS NULL
        """
    )

    op.execute(
        """
        UPDATE products
        SET owner_user_id = (
            SELECT id FROM users WHERE email = 'demo@skinsunny.app' LIMIT 1
        )
        WHERE owner_user_id IS NULL
          AND EXISTS (SELECT 1 FROM users WHERE email = 'demo@skinsunny.app')
        """
    )

    op.execute(
        """
        UPDATE products
        SET owner_user_id = (SELECT id FROM users ORDER BY id ASC LIMIT 1)
        WHERE owner_user_id IS NULL
          AND EXISTS (SELECT 1 FROM users)
        """
    )

    op.drop_index(op.f('ix_products_barcode'), table_name='products')
    op.create_index(op.f('ix_products_barcode'), 'products', ['barcode'], unique=False)
    op.create_index(op.f('ix_products_owner_user_id'), 'products', ['owner_user_id'], unique=False)
    op.alter_column('products', 'owner_user_id', nullable=False)
    op.create_foreign_key(
        'fk_products_owner_user_id_users',
        'products',
        'users',
        ['owner_user_id'],
        ['id'],
        ondelete='CASCADE',
    )
    op.create_unique_constraint('uq_product_owner_barcode', 'products', ['owner_user_id', 'barcode'])


def downgrade() -> None:
    # Unsafe on populated DBs: duplicate barcodes across owners will fail global unique restore.
    op.drop_constraint('uq_product_owner_barcode', 'products', type_='unique')
    op.drop_constraint('fk_products_owner_user_id_users', 'products', type_='foreignkey')
    op.drop_index(op.f('ix_products_owner_user_id'), table_name='products')
    op.drop_column('products', 'owner_user_id')
    op.drop_index(op.f('ix_products_barcode'), table_name='products')
    op.create_index(op.f('ix_products_barcode'), 'products', ['barcode'], unique=True)
