from __future__ import annotations

from sqlalchemy import (
    Boolean,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class Product(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'products'
    __table_args__ = (
        UniqueConstraint(
            'owner_user_id', 'barcode', name='uq_product_owner_barcode'
        ),
    )

    owner_user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    barcode: Mapped[str | None] = mapped_column(
        String(64), unique=False, nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(255), index=True)
    brand: Mapped[str | None] = mapped_column(
        String(255), nullable=True, index=True
    )
    category: Mapped[str | None] = mapped_column(
        String(100), nullable=True, index=True
    )
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    volume_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    price_vnd: Mapped[int | None] = mapped_column(Integer, nullable=True)
    country_of_origin: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )
    safety_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ewg_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    comedogenic_rating: Mapped[int | None] = mapped_column(
        Integer, nullable=True
    )
    suitable_for: Mapped[list[str]] = mapped_column(JSON, default=list)
    not_suitable_for: Mapped[list[str]] = mapped_column(JSON, default=list)
    skin_concerns_help: Mapped[list[str]] = mapped_column(JSON, default=list)
    description: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    drug_form: Mapped[str | None] = mapped_column(String(100), nullable=True)


class Ingredient(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'ingredients'

    name: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    inci_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    vietnamese_name: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    function_tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    safety_level: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ewg_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    comedogenic_rating: Mapped[int | None] = mapped_column(
        Integer, nullable=True
    )
    description: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    benefits: Mapped[list[str]] = mapped_column(JSON, default=list)
    side_effects: Mapped[list[str]] = mapped_column(JSON, default=list)
    suitable_for: Mapped[list[str]] = mapped_column(JSON, default=list)
    avoid_if: Mapped[list[str]] = mapped_column(JSON, default=list)


class ProductIngredient(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'product_ingredients'
    __table_args__ = (
        UniqueConstraint(
            'product_id', 'ingredient_id', name='uq_product_ingredient'
        ),
    )

    product_id: Mapped[str] = mapped_column(
        ForeignKey('products.id', ondelete='CASCADE'), index=True
    )
    ingredient_id: Mapped[str] = mapped_column(
        ForeignKey('ingredients.id', ondelete='CASCADE'), index=True
    )
    concentration_pct: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )
    position_in_list: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_key_ingredient: Mapped[bool] = mapped_column(Boolean, default=False)
    dosage_text: Mapped[str | None] = mapped_column(String(100), nullable=True)


class IngredientConflict(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'ingredient_conflicts'

    ingredient_a_id: Mapped[str] = mapped_column(
        ForeignKey('ingredients.id', ondelete='CASCADE'), index=True
    )
    ingredient_b_id: Mapped[str] = mapped_column(
        ForeignKey('ingredients.id', ondelete='CASCADE'), index=True
    )
    pair_key: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    conflict_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    severity: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reason: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    alternative_tip: Mapped[str | None] = mapped_column(
        String(2000), nullable=True
    )
    source_reference: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )


class ProductScanLog(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'product_scan_logs'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    product_id: Mapped[str | None] = mapped_column(
        ForeignKey('products.id', ondelete='SET NULL'),
        nullable=True,
        index=True,
    )
    barcode: Mapped[str | None] = mapped_column(String(64), nullable=True)
    query_text: Mapped[str | None] = mapped_column(String(255), nullable=True)
    scan_method: Mapped[str] = mapped_column(String(32), default='barcode')


class UserProductFavorite(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'user_product_favorites'
    __table_args__ = (
        UniqueConstraint(
            'user_id', 'product_id', name='uq_user_product_favorite'
        ),
    )

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    product_id: Mapped[str] = mapped_column(
        ForeignKey('products.id', ondelete='CASCADE'), index=True
    )
