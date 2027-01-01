from __future__ import annotations

from app.modules.routines.skincare_knowledge_base import (
    KNOWLEDGE_BASE,
    UNIVERSAL_CONFLICTS,
)


def build_routine_from_problems(
    problems: list[tuple[str, float]], skin_type: str | None
) -> tuple[list[dict], list[dict]]:
    """Build AM/PM routine steps from detected skin problems.

    Args:
        problems: List of (problem_name, confidence) tuples, sorted by confidence desc.
        skin_type: User's skin type (oily, dry, combination, normal, sensitive).

    Returns:
        (am_steps, pm_steps) — each is a list of step dicts.
    """
    if not problems:
        am, pm = _default_routine(skin_type)
        for i, s in enumerate(am, 1):
            s['step_order'] = i
        for i, s in enumerate(pm, 1):
            s['step_order'] = i
        return am, pm

    # Take top 3 problems
    top_problems = problems[:3]

    # Collect steps from each problem's KB entry
    am_steps_pool: list[dict] = []
    pm_steps_pool: list[dict] = []
    all_conflicts: list[dict] = []
    all_avoid: set[str] = set()

    for problem, _confidence in top_problems:
        entry = KNOWLEDGE_BASE.get(problem)
        if not entry:
            continue
        am_steps_pool.extend(entry.get('am_steps', []))
        pm_steps_pool.extend(entry.get('pm_steps', []))
        all_conflicts.extend(entry.get('conflicts', []))
        all_avoid.update(entry.get('avoid', []))

    # Add universal conflicts
    all_conflicts.extend(UNIVERSAL_CONFLICTS)

    # Merge and deduplicate steps by category
    am_merged = _merge_steps(am_steps_pool, all_conflicts, all_avoid, 'am')
    pm_merged = _merge_steps(pm_steps_pool, all_conflicts, all_avoid, 'pm')

    # Sort by order
    am_merged.sort(key=lambda s: s.get('order', 99))
    pm_merged.sort(key=lambda s: s.get('order', 99))

    # Reassign step_order sequentially
    for i, step in enumerate(am_merged, 1):
        step['step_order'] = i
    for i, step in enumerate(pm_merged, 1):
        step['step_order'] = i

    return am_merged, pm_merged


def _merge_steps(
    steps: list[dict], conflicts: list[dict], avoid: set[str], period: str
) -> list[dict]:
    """Merge steps, deduplicate by category, apply conflict resolution."""
    seen_categories: set[str] = set()
    merged: list[dict] = []

    for step in steps:
        cat = step.get('category', '')
        if cat in seen_categories:
            continue

        # Check if this step's description contains any avoided ingredients
        desc = step.get('description', '').lower()
        if any(a.lower() in desc for a in avoid):
            continue

        seen_categories.add(cat)
        merged.append(dict(step))

    # Apply conflict rules
    merged = _apply_conflict_rules(merged, conflicts, period)

    return merged


def _apply_conflict_rules(
    steps: list[dict], conflicts: list[dict], period: str
) -> list[dict]:
    """Apply ingredient conflict rules to steps."""
    # Build ingredient -> step mapping
    ingredient_steps: dict[str, list[dict]] = {}
    for step in steps:
        desc = step.get('description', '').lower()
        for conflict in conflicts:
            for ing in conflict.get('ingredients', []):
                if ing.lower() in desc:
                    ingredient_steps.setdefault(ing.lower(), []).append(step)

    # Apply rules
    for conflict in conflicts:
        rule = conflict.get('rule', '')
        ings = [i.lower() for i in conflict.get('ingredients', [])]
        if len(ings) < 2:
            continue

        steps_with_ing = []
        for ing in ings:
            steps_with_ing.extend(ingredient_steps.get(ing, []))

        if len(steps_with_ing) < 2:
            continue

        if rule == 'never' or rule == 'never_same_routine':
            # Remove the second conflicting ingredient's step
            for step in steps_with_ing[1:]:
                if step in steps:
                    steps.remove(step)
        elif rule == 'alternate_nights':
            # Add frequency note to both steps
            for step in steps_with_ing:
                step['frequency_note'] = (
                    f'Xen kẽ với {conflict["ingredients"][1 - steps_with_ing.index(step)]}'
                )
        elif rule == 'alternate':
            for step in steps_with_ing:
                step['frequency_note'] = 'Dùng xen kẽ AM/PM'

    return steps


def _default_routine(skin_type: str | None) -> tuple[list[dict], list[dict]]:
    """Default routine when no problems detected."""
    am = [
        {
            'order': 1,
            'category': 'cleanser',
            'description': 'Sữa rửa mặt dịu nhẹ',
            'duration_sec': 60,
        },
        {
            'order': 2,
            'category': 'toner',
            'description': 'Toner cân bằng da',
            'duration_sec': 30,
        },
        {
            'order': 3,
            'category': 'serum',
            'description': 'Serum dưỡng ẩm',
            'duration_sec': 60,
        },
        {
            'order': 4,
            'category': 'moisturizer',
            'description': 'Kem dưỡng ẩm',
            'duration_sec': 60,
        },
        {
            'order': 5,
            'category': 'sunscreen',
            'description': 'SPF 30+',
            'duration_sec': 30,
        },
    ]
    pm = [
        {
            'order': 1,
            'category': 'cleanser',
            'description': 'Double cleanse',
            'duration_sec': 90,
        },
        {
            'order': 2,
            'category': 'serum',
            'description': 'Serum dưỡng ẩm hoặc treatment',
            'duration_sec': 60,
        },
        {
            'order': 3,
            'category': 'moisturizer',
            'description': 'Kem dưỡng ẩm đêm',
            'duration_sec': 60,
        },
    ]

    # Adjust for skin type
    if skin_type == 'oily':
        am[0]['description'] = 'Gel cleanser kiểm soát dầu'
        am[3]['description'] = 'Gel dưỡng ẩm oil-free'
        pm[2]['description'] = 'Gel dưỡng ẩm nhẹ'
    elif skin_type == 'dry':
        am[0]['description'] = 'Sữa rửa mặt dạng sữa/cream'
        am[2]['description'] = 'Hyaluronic Acid serum'
        am[3]['description'] = 'Kem dưỡng ẩm chứa Ceramide'
        pm.append(
            {
                'order': 4,
                'category': 'occlusive',
                'description': 'Vaseline hoặc sleeping mask',
                'duration_sec': 30,
            }
        )
    elif skin_type == 'sensitive':
        am[0]['description'] = 'Sữa rửa mặt dịu nhẹ không bọt'
        am[1]['description'] = 'Toner làm dịu không cồn'
        am[2]['description'] = 'Serum Cica hoặc Niacinamide nhẹ'

    return am, pm
