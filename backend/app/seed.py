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


STEP_KEY_COLUMNS = (
    'condition_code',
    'routine_version',
    'locale',
    'session',
    'step_order',
)
OPTIONAL_STEP_COLUMNS = (
    'session_vi',
    'product_form',
    'concentration_summary',
    'dose_amount',
    'application_area',
    'how_to_apply',
    'frequency',
    'wait_time',
    'avoid_or_do_not_mix',
    'notes',
    'expected_timeline',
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


def _text(row: dict, column: str, default: str = '') -> str:
    return (row.get(column) or default).strip()


def _step_key(row: dict) -> tuple[str, str, str, str, int]:
    """Identifies a routine step; the first three parts are its scope."""
    return (
        _text(row, 'condition_code'),
        _text(row, 'routine_version', 'v1'),
        _text(row, 'locale', 'vi-VN'),
        _text(row, 'session'),
        int(row.get('step_order') or 0),
    )


def _save_conditions(db: Session, rows: list[dict]) -> None:
    known = {c.condition_code: c for c in db.query(SkinCondition).all()}
    for row in rows:
        code = _text(row, 'condition_code')
        if code not in known:
            known[code] = SkinCondition(condition_code=code)
            db.add(known[code])
        condition = known[code]
        condition.condition_en = _text(row, 'condition_en', code)
        condition.condition_vi = _text(row, 'condition_vi', code)
        condition.routine_version = _text(row, 'routine_version', 'v1')
        condition.locale = _text(row, 'locale', 'vi-VN')
        condition.source_refs = _json_list(row.get('source_refs_json'))
    db.commit()


def _fill_step(step: ConditionRoutineStep, row: dict) -> None:
    for column in OPTIONAL_STEP_COLUMNS:
        setattr(step, column, _text(row, column) or None)
    step.step_category = _text(row, 'step_category')
    step.step_name = _text(row, 'step_name')
    step.active_ingredients = _json_list(row.get('active_ingredients_json'))
    step.is_prescription_only = _bool(row.get('is_prescription_only'))
    step.source_refs = _json_list(row.get('source_refs_json'))


def _save_steps(db: Session, rows: list[dict]) -> None:
    """Writes the steps and deletes those the file no longer has."""
    wanted = {_step_key(row) for row in rows}
    scopes = {key[:3] for key in wanted}
    known = {
        tuple(getattr(step, column) for column in STEP_KEY_COLUMNS): step
        for step in db.query(ConditionRoutineStep).all()
    }
    for key, step in known.items():
        if key[:3] in scopes and key not in wanted:
            db.delete(step)
    for row in rows:
        key = _step_key(row)
        if key not in known:
            known[key] = ConditionRoutineStep(
                **dict(zip(STEP_KEY_COLUMNS, key))
            )
            db.add(known[key])
        _fill_step(known[key], row)
    db.commit()


def seed_condition_routine_kb(db: Session) -> None:
    """Loads the routine table from its CSV file, if the file is there."""
    if not CONDITION_ROUTINE_CSV.exists():
        return
    with CONDITION_ROUTINE_CSV.open(
        'r', encoding='utf-8-sig', newline=''
    ) as handle:
        rows = [r for r in csv.DictReader(handle) if _text(r, 'condition_code')]
    _save_conditions(db, rows)
    _save_steps(db, rows)


def seed() -> None:
    """Loads the routine table, and the demo accounts when switched on."""
    with SessionLocal() as db:
        seed_condition_routine_kb(db)
        if settings.demo_accounts_enabled:
            settings.assert_production_secrets()
            create_demo_accounts(db, settings.demo_password)


if __name__ == '__main__':
    seed()
