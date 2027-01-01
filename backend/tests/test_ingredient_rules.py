"""Known ingredient conflicts are found from the written rules."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.modules.products.conflict_rules import find_rule_conflicts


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
