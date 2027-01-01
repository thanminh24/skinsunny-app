"""Known ingredient conflicts are found from the written rules."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.core.db import SessionLocal
from app.database.init_db import init_db
from app.modules.products.conflict_rules import find_rule_conflicts
from app.modules.products.service import (
    create_product_from_scan,
    user_ingredient_conflicts,
)
from app.modules.users.models import User
from tests.test_user_data_removal import make_user


def names(*values: str) -> list[SimpleNamespace]:
    return [SimpleNamespace(id=v, name=v, inci_name=v) for v in values]


@pytest.mark.parametrize(
    ('first', 'second', 'severity'),
    [
        ('Retinol', 'Ascorbic Acid', 'medium'),
        ('Retinyl Palmitate', 'Glycolic Acid', 'medium'),
        ('Benzoyl Peroxide', 'Retinol', 'high'),
        ('Vitamin C', 'Benzoyl Peroxide', 'high'),
        ('Lactic Acid', 'Salicylic Acid', 'low'),
    ],
)
def test_known_pairs_are_reported(first, second, severity):
    found = find_rule_conflicts(names(first, 'Aqua', second))
    assert [c['severity'] for c in found] == [severity]
    assert found[0]['reason'] and found[0]['alternative_tip']


def test_allowed_and_unrelated_pairs_are_not_reported():
    allowed = names('Vitamin C', 'Niacinamide', 'Glycerin')
    assert find_rule_conflicts(allowed) == []


def test_bha_as_a_preservative_is_not_salicylic_acid():
    assert find_rule_conflicts(names('BHA', 'Retinol')) == []


def test_two_forms_of_one_family_do_not_conflict():
    assert find_rule_conflicts(names('Retinol', 'Retinal')) == []


@pytest.mark.parametrize(
    ('labels', 'kind'),
    [
        (['Retinol, Ascorbic Acid'], 'same_product'),
        (['Retinol', 'Ascorbic Acid'], 'separation'),
    ],
)
def test_advice_fits_where_the_ingredients_are(labels, kind):
    init_db()
    user_id, _, _ = make_user()
    with SessionLocal() as db:
        user = db.get(User, user_id)
        for number, text in enumerate(labels):
            create_product_from_scan(
                db, user, name=f'P{number}', ingredients_text=text
            )
        found = user_ingredient_conflicts(db, user)
    assert [item['conflict_type'] for item in found] == [kind]
