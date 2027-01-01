"""The routine table follows its CSV file, whatever was there before."""

from __future__ import annotations

from app.core.db import SessionLocal
from app.database.init_db import init_db
from app.modules.routines.models import ConditionRoutineStep, SkinCondition
from app.seed import seed_condition_routine_kb


def table(db) -> list[tuple]:
    columns = [
        column.name
        for column in ConditionRoutineStep.__table__.columns
        if column.name not in ('id', 'created_at', 'updated_at')
    ]
    rows = db.query(ConditionRoutineStep).all()
    return sorted(
        tuple(str(getattr(row, name)) for name in columns) for row in rows
    )


def test_loading_again_repairs_and_removes_steps():
    init_db()
    with SessionLocal() as db:
        seed_condition_routine_kb(db)
        first = table(db)
        assert first
        assert db.query(SkinCondition).count() > 1
        step = db.query(ConditionRoutineStep).first()
        db.add(
            ConditionRoutineStep(
                condition_code=step.condition_code,
                routine_version=step.routine_version,
                locale=step.locale,
                session=step.session,
                step_order=99,
                step_category='old',
                step_name='old',
            )
        )
        step.step_name = 'changed'
        db.commit()
        seed_condition_routine_kb(db)
        assert table(db) == first
