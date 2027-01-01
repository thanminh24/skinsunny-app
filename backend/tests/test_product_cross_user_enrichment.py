from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.modules.products.models import Ingredient, ProductIngredient
from app.modules.products.service import create_product_from_scan
from app.modules.users.models import User


def _session():
    engine = create_engine(
        'sqlite:///:memory:',
        future=True,
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )
    return SessionLocal()


def _ingredient_names(db, product_id: str) -> set[str]:
    rows = (
        db.query(Ingredient.name)
        .join(
            ProductIngredient, ProductIngredient.ingredient_id == Ingredient.id
        )
        .filter(ProductIngredient.product_id == product_id)
        .all()
    )
    return {name for (name,) in rows}


def test_same_barcode_enriches_both_users_without_overwriting() -> None:
    db = _session()
    user_a = User(full_name='User A', email='a@test.com')
    user_b = User(full_name='User B', email='b@test.com')
    db.add_all([user_a, user_b])
    db.commit()
    db.refresh(user_a)
    db.refresh(user_b)

    product_a = create_product_from_scan(
        db,
        user_a,
        name='Shared Serum',
        brand='SkinSunny',
        barcode='999000111',
        ingredients_text='Water, Glycerin',
        scan_method='manual',
    )
    product_a.description = 'Original description from A'
    db.commit()
    db.refresh(product_a)

    product_b = create_product_from_scan(
        db,
        user_b,
        name='Shared Serum',
        brand='SkinSunny',
        barcode='999000111',
        ingredients_text='Niacinamide',
        scan_method='manual',
    )
    db.refresh(product_a)
    db.refresh(product_b)

    assert product_b.id != product_a.id
    assert product_b.owner_user_id == user_b.id
    assert product_b.description == 'Original description from A'
    assert _ingredient_names(db, product_b.id) == {
        'Water',
        'Glycerin',
        'Niacinamide',
    }
    assert _ingredient_names(db, product_a.id) == {
        'Water',
        'Glycerin',
        'Niacinamide',
    }
    assert product_a.description == 'Original description from A'
