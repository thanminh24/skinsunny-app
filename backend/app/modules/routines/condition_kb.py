from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.modules.routines.models import (
    ConditionRoutineStep,
    SkinCondition,
    UserRoutinePlan,
)
from app.modules.users.models import User

SESSION_BY_ROUTINE_TYPE = {
    'morning': 'morning',
    'evening': 'evening',
    'noon': 'noon',
    'afternoon': 'noon',
}


def normalize_condition_code(problem: str | None) -> str:
    return (problem or '').strip().upper().replace(' ', '_').replace('-', '_')


def get_condition(db: Session, problem: str | None) -> SkinCondition | None:
    code = normalize_condition_code(problem)
    if not code:
        return None
    return db.get(SkinCondition, code)


def get_condition_steps(
    db: Session, condition_code: str, routine_type: str, locale: str = 'vi-VN'
) -> list[ConditionRoutineStep]:
    session = SESSION_BY_ROUTINE_TYPE.get(routine_type, routine_type)
    return (
        db.query(ConditionRoutineStep)
        .filter(
            ConditionRoutineStep.condition_code == condition_code,
            ConditionRoutineStep.locale == locale,
            ConditionRoutineStep.session == session,
        )
        .order_by(ConditionRoutineStep.step_order.asc())
        .all()
    )


def build_steps_from_condition_db(
    db: Session,
    problems: list[tuple[str, float]],
    routine_type: str,
    locale: str = 'vi-VN',
) -> tuple[SkinCondition | None, list[dict[str, Any]]]:
    for problem, _confidence in problems[:3]:
        condition = get_condition(db, problem)
        if not condition:
            continue
        rows = get_condition_steps(
            db, condition.condition_code, routine_type, locale=locale
        )
        if rows:
            return condition, [_row_to_step(row, condition) for row in rows]
    return None, []


def build_condition_context(
    db: Session, condition_code: str, locale: str = 'vi-VN'
) -> str:
    condition = db.get(SkinCondition, condition_code)
    if not condition:
        return ''
    rows = (
        db.query(ConditionRoutineStep)
        .filter(
            ConditionRoutineStep.condition_code == condition_code,
            ConditionRoutineStep.locale == locale,
        )
        .order_by(
            ConditionRoutineStep.session.asc(),
            ConditionRoutineStep.step_order.asc(),
        )
        .all()
    )
    lines = [f'Tình trạng: {condition.condition_vi} ({condition.condition_en})']
    for row in rows[:16]:
        lines.append(
            f'- {row.session_vi or row.session} #{row.step_order}: {row.step_name}. '
            f'Cách thực hiện: {row.how_to_apply or "theo hướng dẫn"}. '
            f'Tần suất: {row.frequency or "theo khả năng dung nạp"}. '
            f'Lưu ý: {row.avoid_or_do_not_mix or row.notes or "không có"}'
        )
    return '\n'.join(lines)


def upsert_user_routine_plan(
    db: Session,
    user: User,
    condition: SkinCondition | None,
    routine_type: str,
    steps: list[dict[str, Any]],
) -> None:
    condition_code = condition.condition_code if condition else None
    condition_vi = condition.condition_vi if condition else None
    payload = {
        'routine_type': routine_type,
        'condition_code': condition_code,
        'condition_vi': condition_vi,
        'steps': steps,
        'notes': _collect_plan_notes(steps),
    }
    plan = db.get(UserRoutinePlan, user.id)
    if not plan:
        plan = UserRoutinePlan(user_id=user.id)
    plan.condition_code = condition_code
    plan.condition_vi = condition_vi
    plan.routine_json = payload
    plan.generated_at = datetime.now(timezone.utc)
    db.add(plan)


def _collect_plan_notes(steps: list[dict[str, Any]]) -> list[str]:
    seen: set[str] = set()
    notes: list[str] = []
    for step in steps:
        for key in ('caution_note', 'product_note'):
            value = str(step.get(key) or '').strip()
            if value and value not in seen:
                seen.add(value)
                notes.append(value)
    return notes


def _row_to_step(
    row: ConditionRoutineStep, condition: SkinCondition
) -> dict[str, Any]:
    description_parts: list[str] = []
    if row.how_to_apply:
        description_parts.append(row.how_to_apply.strip())
    if row.dose_amount:
        description_parts.append(f'Liều lượng: {row.dose_amount}.')
    if row.application_area:
        description_parts.append(f'Vùng bôi: {row.application_area}.')
    if row.wait_time:
        description_parts.append(f'Thời gian chờ: {row.wait_time}.')

    caution_parts: list[str] = []
    if row.avoid_or_do_not_mix:
        caution_parts.append(row.avoid_or_do_not_mix.strip())
    if row.notes:
        caution_parts.append(row.notes.strip())
    if row.is_prescription_only:
        caution_parts.append(
            'Bước này có thể cần bác sĩ hoặc đơn thuốc tùy thị trường.'
        )

    product_parts: list[str] = []
    if row.product_form:
        product_parts.append(f'Dạng sản phẩm nên dùng: {row.product_form}.')
    if row.concentration_summary:
        product_parts.append(f'Nồng độ hoạt chất: {row.concentration_summary}.')

    return {
        'step_order': row.step_order,
        'step_name': row.step_name,
        'category': row.step_category,
        'description': ' '.join(description_parts) or row.step_name,
        'duration_sec': 60,
        'frequency_note': row.frequency.strip() if row.frequency else None,
        'caution_note': ' '.join(caution_parts) or None,
        'product_note': ' '.join(product_parts) or None,
        'condition_code': condition.condition_code,
        'condition_vi': condition.condition_vi,
        'active_ingredients': row.active_ingredients,
    }
