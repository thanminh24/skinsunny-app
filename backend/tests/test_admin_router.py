from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.modules.admin.metrics import build_status_report
from app.modules.admin.models import AdminAccessEvent
from app.modules.admin.router import get_ux_analytics
from app.modules.ai_chat.models import AIChatMessage, AIChatSession
from app.modules.captures.models import SkinAnalysis, SkinCapture
from app.modules.products.models import Product
from app.modules.routines.models import (
    Routine,
    RoutineStep,
    RoutineStepCompletion,
)
from app.modules.surveys.models import SurveyResponse
from app.modules.users.models import User

METRIC_TABLES = [
    User.__table__,
    Product.__table__,
    SkinCapture.__table__,
    SkinAnalysis.__table__,
    Routine.__table__,
    RoutineStep.__table__,
    AIChatSession.__table__,
    AIChatMessage.__table__,
    RoutineStepCompletion.__table__,
    SurveyResponse.__table__,
    AdminAccessEvent.__table__,
]


def _create_metric_tables(engine) -> None:
    for table in METRIC_TABLES:
        table.create(bind=engine)


def _drop_metric_tables(engine) -> None:
    for table in reversed(METRIC_TABLES):
        table.drop(bind=engine)


def test_ux_analytics_empty_response_matches_admin_contract() -> None:
    engine = create_engine(
        'sqlite:///:memory:',
        future=True,
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
    User.__table__.create(bind=engine)
    SurveyResponse.__table__.create(bind=engine)
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )

    user = User(
        full_name='SkinSunny Demo',
        email='demo@skinsunny.app',
        plan_type='admin',
        is_admin=True,
        is_email_verified=True,
    )

    db = SessionLocal()
    try:
        data = get_ux_analytics(db, user)
    finally:
        db.close()
        SurveyResponse.__table__.drop(bind=engine)
        User.__table__.drop(bind=engine)

    assert data['total_responses'] == 0
    assert data['satisfaction_score_distribution'] == {}
    assert data['return_intention_distribution'] == {}
    assert data['recent_responses'] == []


def test_status_report_uses_live_database_counts_and_routine_rate() -> None:
    engine = create_engine(
        'sqlite:///:memory:',
        future=True,
        poolclass=StaticPool,
        connect_args={'check_same_thread': False},
    )
    _create_metric_tables(engine)
    SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, future=True
    )
    now = datetime.now(timezone.utc)
    today = now.date()

    db = SessionLocal()
    try:
        demo = User(
            full_name='Demo',
            email='demo@skinsunny.app',
            plan_type='admin',
            is_admin=True,
            is_email_verified=True,
        )
        free = User(
            full_name='Free User',
            email='free@test.local',
            plan_type='trial',
            is_email_verified=True,
        )
        paid = User(
            full_name='Paid User',
            email='paid@test.local',
            plan_type='pro',
            is_email_verified=True,
        )
        db.add_all([demo, free, paid])
        db.flush()

        routine = Routine(
            user_id=free.id,
            name='Daily',
            routine_type='morning',
            is_active=True,
            created_at=now - timedelta(days=9),
        )
        db.add(routine)
        db.flush()
        steps = [
            RoutineStep(
                routine_id=routine.id, step_order=1, step_name='Cleanse'
            ),
            RoutineStep(
                routine_id=routine.id, step_order=2, step_name='Moisturize'
            ),
        ]
        db.add_all(steps)
        db.flush()

        completion_days = [
            today - timedelta(days=offset) for offset in range(5)
        ]
        db.add_all(
            RoutineStepCompletion(
                user_id=free.id, routine_step_id=step.id, completed_on=day
            )
            for step in steps
            for day in completion_days
        )
        db.add_all(
            AdminAccessEvent(
                method='GET',
                path='/api/v1/dashboard/home',
                status_code=200,
                occurred_at=now,
            )
            for _ in range(3)
        )
        db.commit()

        data = build_status_report(db)
    finally:
        db.close()
        _drop_metric_tables(engine)

    assert data['growth_stats']['total_registered'] == 2
    assert data['growth_stats']['paid_users'] == 1
    assert data['growth_stats']['free_users'] == 1
    assert data['growth_stats']['conversion_rate'] == 50.0
    assert data['growth_stats']['total_visits'] == 3
    assert data['routine_completion_rate'] == 50.0
