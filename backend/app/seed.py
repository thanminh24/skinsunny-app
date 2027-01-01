from __future__ import annotations

import csv
import json
from pathlib import Path

from sqlalchemy.orm import Session

import app.database.init_db  # noqa: F401
from app.core.config import settings
from app.core.db import SessionLocal
from app.demo_accounts import create_demo_accounts
from app.modules.routines.models import ConditionRoutineStep, SkinCondition

CONDITION_ROUTINE_CSV = (
    Path(__file__).resolve().parents[1]
    / 'data'
    / 'skinsunny_condition_routine_steps_detailed.csv'
)


def _json_list(value: str | None) -> list:
    if not value:
        return []
    try:
        parsed = json.loads(value)
        return parsed if isinstance(parsed, list) else []
    except json.JSONDecodeError:
        return []


def _bool(value: str | None) -> bool:
    return str(value or '').strip().lower() in {'true', '1', 'yes', 'y'}


def seed_condition_routine_kb(db: Session) -> None:
    if not CONDITION_ROUTINE_CSV.exists():
        return

    with CONDITION_ROUTINE_CSV.open(
        'r', encoding='utf-8-sig', newline=''
    ) as handle:
        rows = list(csv.DictReader(handle))

    existing_conditions = {
        condition.condition_code: condition
        for condition in db.query(SkinCondition).all()
    }
    for row in rows:
        condition_code = (row.get('condition_code') or '').strip()
        if not condition_code:
            continue
        condition = existing_conditions.get(condition_code)
        if not condition:
            condition = SkinCondition(condition_code=condition_code)
            db.add(condition)
            existing_conditions[condition_code] = condition
        condition.condition_en = (
            row.get('condition_en') or condition_code
        ).strip()
        condition.condition_vi = (
            row.get('condition_vi') or condition_code
        ).strip()
        condition.routine_version = (row.get('routine_version') or 'v1').strip()
        condition.locale = (row.get('locale') or 'vi-VN').strip()
        condition.source_refs = _json_list(row.get('source_refs_json'))
    db.commit()

    csv_step_keys: set[tuple[str, str, str, str, int]] = set()
    csv_scopes: set[tuple[str, str, str]] = set()
    for row in rows:
        condition_code = (row.get('condition_code') or '').strip()
        routine_version = (row.get('routine_version') or 'v1').strip()
        locale = (row.get('locale') or 'vi-VN').strip()
        session = (row.get('session') or '').strip()
        step_order = int(row.get('step_order') or 0)
        csv_step_keys.add(
            (condition_code, routine_version, locale, session, step_order)
        )
        csv_scopes.add((condition_code, routine_version, locale))

    existing_steps = {
        (
            step.condition_code,
            step.routine_version,
            step.locale,
            step.session,
            step.step_order,
        ): step
        for step in db.query(ConditionRoutineStep).all()
    }

    for step_key, step in list(existing_steps.items()):
        scope = step_key[:3]
        if scope in csv_scopes and step_key not in csv_step_keys:
            db.delete(step)
            existing_steps.pop(step_key, None)

    for row in rows:
        condition_code = (row.get('condition_code') or '').strip()
        if not condition_code:
            continue
        routine_version = (row.get('routine_version') or 'v1').strip()
        locale = (row.get('locale') or 'vi-VN').strip()
        session = (row.get('session') or '').strip()
        step_order = int(row.get('step_order') or 0)
        step_key = (
            condition_code,
            routine_version,
            locale,
            session,
            step_order,
        )
        source_refs = _json_list(row.get('source_refs_json'))

        step = existing_steps.get(step_key)
        if not step:
            step = ConditionRoutineStep(
                condition_code=condition_code,
                routine_version=routine_version,
                locale=locale,
                session=session,
                step_order=step_order,
            )
            db.add(step)
            existing_steps[step_key] = step
        step.session_vi = (row.get('session_vi') or '').strip() or None
        step.step_category = (row.get('step_category') or '').strip()
        step.step_name = (row.get('step_name') or '').strip()
        step.product_form = (row.get('product_form') or '').strip() or None
        step.active_ingredients = _json_list(row.get('active_ingredients_json'))
        step.concentration_summary = (
            row.get('concentration_summary') or ''
        ).strip() or None
        step.dose_amount = (row.get('dose_amount') or '').strip() or None
        step.application_area = (
            row.get('application_area') or ''
        ).strip() or None
        step.how_to_apply = (row.get('how_to_apply') or '').strip() or None
        step.frequency = (row.get('frequency') or '').strip() or None
        step.wait_time = (row.get('wait_time') or '').strip() or None
        step.avoid_or_do_not_mix = (
            row.get('avoid_or_do_not_mix') or ''
        ).strip() or None
        step.notes = (row.get('notes') or '').strip() or None
        step.expected_timeline = (
            row.get('expected_timeline') or ''
        ).strip() or None
        step.is_prescription_only = _bool(row.get('is_prescription_only'))
        step.source_refs = source_refs
    db.commit()


def seed() -> None:
    """Loads the routine table, and the demo accounts when switched on."""
    with SessionLocal() as db:
        seed_condition_routine_kb(db)
        if settings.demo_accounts_enabled:
            settings.assert_production_secrets()
            create_demo_accounts(db, settings.demo_password)


if __name__ == '__main__':
    seed()
