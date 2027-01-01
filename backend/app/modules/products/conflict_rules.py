"""Finds known ingredient conflicts from the written skincare rules.

The pairs come from the routine knowledge base, so the product pages and the
routines follow the same rules. An empty result means that no rule matched,
not that the ingredients are safe together.
"""

from __future__ import annotations

from itertools import combinations
from typing import Protocol

from app.modules.routines.skincare_knowledge_base import (
    KNOWLEDGE_BASE,
    UNIVERSAL_CONFLICTS,
)

FAMILY_NAMES = {
    'Retinol': ('retinol', 'retinal', 'retinyl', 'tretinoin', 'adapalene'),
    'Vitamin C': ('ascorbic acid', 'vitamin c'),
    'AHA': ('glycolic acid', 'lactic acid', 'mandelic acid'),
    'BHA': ('salicylic acid',),
    'Benzoyl Peroxide': ('benzoyl peroxide',),
}
RULE_FAMILY = {'Glycolic Acid': 'AHA', 'Salicylic Acid': 'BHA'}
SAME_PRODUCT_TIP = (
    'Hai thành phần này nằm trong cùng một sản phẩm. '
    'Nên thử trên vùng da nhỏ trước khi dùng.'
)
SEPARATE_TIP = 'Dùng vào các buổi hoặc các tối khác nhau, không dùng cùng lúc.'
RULE_EFFECT = {
    'never': ('high', 'conflict', 'Không dùng chung trong một routine.'),
    'never_same_routine': (
        'high',
        'conflict',
        'Không dùng chung trong một routine.',
    ),
    'alternate_nights': ('medium', 'separation', SEPARATE_TIP),
    'alternate': ('medium', 'separation', SEPARATE_TIP),
    'same_session_limit': (
        'low',
        'separation',
        'Hạn chế dùng chung, tối đa 3 lần mỗi tuần.',
    ),
}
SEVERITY_ORDER = ('low', 'medium', 'high')
REASON_VI = {
    'Over-exfoliation': 'Dễ tẩy tế bào chết quá mức.',
    'Irritation': 'Dễ gây kích ứng da.',
    'Combined irritation, reduced efficacy': (
        'Dễ gây kích ứng và làm giảm hiệu quả.'
    ),
    'Oxidizes retinol': 'Benzoyl Peroxide làm oxy hóa retinol.',
    'pH conflict': 'Hai thành phần cần độ pH khác nhau.',
}
DEFAULT_REASON = 'Hai thành phần này không nên dùng cùng lúc.'


class NamedIngredient(Protocol):
    """An ingredient with the names printed on a label."""

    name: str
    inci_name: str | None


def _collect_rules() -> dict[frozenset[str], dict[str, str]]:
    """Gathers one rule for each pair of families, the strictest one."""
    entries = [c for kb in KNOWLEDGE_BASE.values() for c in kb['conflicts']]
    rules: dict[frozenset[str], dict[str, str]] = {}
    for entry in entries + UNIVERSAL_CONFLICTS:
        effect = RULE_EFFECT.get(entry['rule'])
        if effect is None:
            continue
        pair = frozenset(RULE_FAMILY.get(n, n) for n in entry['ingredients'])
        severity, conflict_type, tip = effect
        known = rules.get(pair)
        reason = REASON_VI.get(entry.get('reason', ''))
        if known and _rank(known['severity']) >= _rank(severity):
            known['reason'] = known['reason'] or reason
            continue
        rules[pair] = {
            'severity': severity,
            'conflict_type': conflict_type,
            'alternative_tip': tip,
            'reason': reason or (known or {}).get('reason'),
        }
    return rules


def _rank(severity: str) -> int:
    return SEVERITY_ORDER.index(severity)


PAIR_RULES = _collect_rules()


def _family(item: NamedIngredient) -> str | None:
    """Returns the rule family of an ingredient, if it has one."""
    label = f'{item.name} {item.inci_name or ""}'.lower()
    for family, names in FAMILY_NAMES.items():
        if any(name in label for name in names):
            return family
    return None


def find_rule_conflicts(ingredients: list) -> list[dict]:
    """Finds every pair of ingredients that a written rule warns about.

    Args:
        ingredients: Ingredient rows, or any objects with the same names.

    Returns:
        One dict per pair: both ingredients, severity, type, reason and tip.
    """
    known = [(i, f) for i in ingredients if (f := _family(i))]
    found = []
    for (first, family_a), (second, family_b) in combinations(known, 2):
        rule = PAIR_RULES.get(frozenset((family_a, family_b)))
        if family_a == family_b or not rule:
            continue
        found.append(
            {
                **rule,
                'ingredient_a': first,
                'ingredient_b': second,
                'reason': rule['reason'] or DEFAULT_REASON,
            }
        )
    return found
