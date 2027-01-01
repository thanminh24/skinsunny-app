"""A ticked routine step stays ticked after a repeated scan."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.core.db import SessionLocal
from app.database.init_db import init_db
from app.modules.captures.models import SkinAnalysis, SkinCapture
from app.modules.routines.service import (
    complete_step,
    get_active_routine_synced,
)
from app.modules.users.models import User
from app.seed import seed_condition_routine_kb
from tests.test_user_data_removal import SCORES, make_user


def add_analysis(
    db,
    user_id: str,
    when: datetime,
    condition: str = 'LARGE PORES ON FACE',
) -> None:
    capture = SkinCapture(user_id=user_id, image_url='x', captured_at=when)
    db.add(capture)
    db.flush()
    db.add(
        SkinAnalysis(
            capture_id=capture.id,
            user_id=user_id,
            analyzed_at=when,
            **SCORES,
            ai_summary='ok',
            zone_breakdown={
                'model_details': {'face_condition_top1': {condition: 0.9}}
            },
        )
    )
    db.commit()


def test_tick_survives_a_second_scan_with_the_same_result():
    init_db()
    user_id, _, _ = make_user()
    with SessionLocal() as db:
        user = db.get(User, user_id)
        now = datetime.now(timezone.utc)
        add_analysis(db, user_id, now - timedelta(seconds=2))
        get_active_routine_synced(db, user)
        add_analysis(db, user_id, datetime.now(timezone.utc))
        detail = get_active_routine_synced(db, user)
        step_id = detail['steps'][0].id
        complete_step(db, user, detail['routine'].id, step_id)
        db.expire_all()
        again = get_active_routine_synced(db, user)
        assert again['completed_steps_today'] == 1
        assert again['steps'][0].id == step_id


def scan_tick_scan(db, user: User, second: str) -> tuple[dict, dict]:
    """Ticks every step between two scans and returns both routines."""
    seed_condition_routine_kb(db)
    add_analysis(db, user.id, datetime.now(timezone.utc))
    detail = get_active_routine_synced(db, user)
    before = {step.step_name: step.id for step in detail['steps']}
    for step_id in before.values():
        complete_step(db, user, detail['routine'].id, step_id)
    add_analysis(db, user.id, datetime.now(timezone.utc), second)
    db.expire_all()
    return before, get_active_routine_synced(db, user)


def test_ticks_made_before_a_second_scan_are_kept():
    init_db()
    user_id, _, _ = make_user()
    with SessionLocal() as db:
        user = db.get(User, user_id)
        before, after = scan_tick_scan(db, user, 'LARGE PORES ON FACE')
        assert after['total_steps'] == len(before)
        assert after['completed_steps_today'] == len(before)


def test_only_steps_still_in_the_routine_keep_their_tick():
    init_db()
    user_id, _, _ = make_user()
    with SessionLocal() as db:
        user = db.get(User, user_id)
        before, after = scan_tick_scan(db, user, 'HORMONAL ACNE')
        names = [step.step_name for step in after['steps']]
        ticked = {s.step_name for s in after['steps'] if s.is_completed_today}
        assert set(names) != set(before)
        assert ticked == set(names) & set(before)
        orders = [step.step_order for step in after['steps']]
        assert orders == list(range(1, len(names) + 1))
