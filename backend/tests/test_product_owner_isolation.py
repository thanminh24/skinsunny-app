from __future__ import annotations

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.modules.products.service import (
    create_product_from_scan,
    delete_product,
    get_product,
    list_products,
)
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


def test_user_cannot_access_other_users_product() -> None:
    db = _session()
    user_a = User(full_name='User A', email='a@test.com')
    user_b = User(full_name='User B', email='b@test.com')
    db.add_all([user_a, user_b])
    db.commit()
    db.refresh(user_a)
    db.refresh(user_b)

    product = create_product_from_scan(
        db,
        user_a,
        name='Barrier Serum',
        brand='SkinSunny',
        barcode='1234567890',
        ingredients_text='Water, Glycerin',
    )

    assert all(item.id != product.id for item in list_products(db, user_b))
    with pytest.raises(HTTPException) as exc:
        get_product(db, product.id, user_b)
    assert exc.value.status_code == 404
    assert get_product(db, product.id, user_a).id == product.id


def test_delete_product_is_owner_scoped() -> None:
    db = _session()
    user_a = User(full_name='User A', email='da@test.com')
    user_b = User(full_name='User B', email='db@test.com')
    db.add_all([user_a, user_b])
    db.commit()
    db.refresh(user_a)
    db.refresh(user_b)

    product = create_product_from_scan(
        db,
        user_a,
        name='Delete Me',
        barcode='9990001112',
        ingredients_text='Water',
    )

    # User B cannot delete User A's product.
    with pytest.raises(HTTPException) as exc:
        delete_product(db, user_b, product.id)
    assert exc.value.status_code == 404

    # Owner can delete it; afterwards it is gone.
    delete_product(db, user_a, product.id)
    assert list_products(db, user_a) == []
    with pytest.raises(HTTPException) as exc2:
        get_product(db, product.id, user_a)
    assert exc2.value.status_code == 404
