from __future__ import annotations

from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.notifications.service import create_notification
from app.modules.routines.condition_kb import (
    build_steps_from_condition_db,
    upsert_user_routine_plan,
)
from app.modules.routines.models import (
    Routine,
    RoutineStep,
    RoutineStepCompletion,
    UserRoutinePlan,
)
from app.modules.routines.routine_builder import build_routine_from_problems
from app.modules.routines.routine_llm_tips import personalize_routine_tips
from app.modules.users.models import User

DEFAULT_ROUTINE_TEMPLATES = {
    'morning': [
        {
            'step_order': 1,
            'step_name': 'Gentle Cleanser',
            'step_category': 'cleanse',
            'duration_seconds': 60,
            'icon_name': 'cleanser',
        },
        {
            'step_order': 2,
            'step_name': 'Hydrating Toner',
            'step_category': 'hydrate',
            'duration_seconds': 45,
            'icon_name': 'toner',
        },
        {
            'step_order': 3,
            'step_name': 'Serum',
            'step_category': 'treat',
            'duration_seconds': 45,
            'icon_name': 'serum',
        },
        {
            'step_order': 4,
            'step_name': 'Sunscreen',
            'step_category': 'protect',
            'duration_seconds': 30,
            'icon_name': 'sunscreen',
        },
    ],
    'noon': [
        {
            'step_order': 1,
            'step_name': 'Oil Blotting / Rinse',
            'step_category': 'oil_control',
            'duration_seconds': 30,
            'icon_name': 'toner',
        },
        {
            'step_order': 2,
            'step_name': 'Light Moisture Mist',
            'step_category': 'hydrate',
            'duration_seconds': 30,
            'icon_name': 'toner',
        },
        {
            'step_order': 3,
            'step_name': 'Reapply Sunscreen',
            'step_category': 'protect',
            'duration_seconds': 30,
            'icon_name': 'sunscreen',
        },
    ],
    'afternoon': [
        {
            'step_order': 1,
            'step_name': 'Refresh Skin',
            'step_category': 'soothing',
            'duration_seconds': 30,
            'icon_name': 'toner',
        },
        {
            'step_order': 2,
            'step_name': 'Barrier Support',
            'step_category': 'barrier_repair',
            'duration_seconds': 30,
            'icon_name': 'cream',
        },
        {
            'step_order': 3,
            'step_name': 'Sun Protection Check',
            'step_category': 'protect',
            'duration_seconds': 30,
            'icon_name': 'sunscreen',
        },
    ],
    'evening': [
        {
            'step_order': 1,
            'step_name': 'Makeup Remover / First Cleanse',
            'step_category': 'cleanse',
            'duration_seconds': 60,
            'icon_name': 'oil-cleanser',
        },
        {
            'step_order': 2,
            'step_name': 'Second Cleanse',
            'step_category': 'cleanse',
            'duration_seconds': 60,
            'icon_name': 'foam-cleanser',
        },
        {
            'step_order': 3,
            'step_name': 'Treatment Serum',
            'step_category': 'treat',
            'duration_seconds': 45,
            'icon_name': 'serum',
        },
        {
            'step_order': 4,
            'step_name': 'Moisturizer',
            'step_category': 'seal',
            'duration_seconds': 30,
            'icon_name': 'cream',
        },
    ],
}


def list_routines(db: Session, user: User) -> list[Routine]:
    return (
        db.query(Routine)
        .filter(Routine.user_id == user.id)
        .order_by(Routine.updated_at.desc())
        .all()
    )


def get_active_routine(db: Session, user: User) -> Routine | None:
    return (
        db.query(Routine)
        .filter(Routine.user_id == user.id, Routine.is_active == True)
        .order_by(Routine.updated_at.desc())
        .first()
    )


def _latest_analysis_for_user(db: Session, user: User):
    from app.modules.captures.models import SkinAnalysis

    return (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.user_id == user.id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )


def _analysis_problems(analysis) -> list[tuple[str, float]]:
    if not analysis or not analysis.zone_breakdown:
        return []
    model_details = analysis.zone_breakdown.get('model_details', {})
    top1 = model_details.get('face_condition_top1', {})
    if isinstance(top1, dict):
        return [(str(name), float(score or 0)) for name, score in top1.items()]
    return []


def _as_aware(value: datetime | None) -> datetime | None:
    if not value:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _routine_needs_latest_analysis_sync(
    db: Session, user: User, routine: Routine
) -> bool:
    latest_analysis = _latest_analysis_for_user(db, user)
    if not latest_analysis:
        return False
    routine_updated_at = _as_aware(routine.updated_at)
    analyzed_at = _as_aware(latest_analysis.analyzed_at)
    plan = db.get(UserRoutinePlan, user.id)
    plan_generated_at = _as_aware(plan.generated_at) if plan else None
    if not routine_updated_at or not analyzed_at:
        return False
    return (
        routine_updated_at < analyzed_at
        or not plan
        or (plan_generated_at is not None and plan_generated_at < analyzed_at)
    )


def get_active_routine_synced(db: Session, user: User) -> dict:
    """Return active routine, regenerating it from latest analysis when needed."""
    routine = get_active_routine(db, user)
    if not routine:
        routines = ensure_default_routines(db, user)
        routine = routines[0] if routines else None
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='No active routine'
        )
    if _routine_needs_latest_analysis_sync(db, user, routine):
        return regenerate_routine(db, user, routine.id)
    return get_routine_detail(db, user, routine.id)


def create_routine(db: Session, user: User, data: dict) -> Routine:
    steps = data.pop('steps', [])
    routine = Routine(user_id=user.id, **data)
    db.add(routine)
    db.flush()
    for step_data in steps:
        db.add(RoutineStep(routine_id=routine.id, **step_data))
    create_notification(
        db,
        user.id,
        title='Routine updated',
        message=f'Routine {routine.name} đã được tạo thành công.',
        notification_type='routine',
        action_url='/routine',
        metadata_json={'routine_id': routine.id},
    )
    db.commit()
    db.refresh(routine)
    return routine


def ensure_default_routines(db: Session, user: User) -> list[Routine]:
    existing = list_routines(db, user)
    if existing:
        return existing
    created = []
    for routine_type, steps in DEFAULT_ROUTINE_TEMPLATES.items():
        routine = create_routine(
            db,
            user,
            {
                'name': f'{routine_type.title()} Routine',
                'routine_type': routine_type,
                'skin_type_target': user.skin_type,
                'is_ai_generated': True,
                'steps': steps,
            },
        )
        created.append(routine)
    return created


def get_routine(db: Session, user: User, routine_id: str) -> Routine:
    routine = (
        db.query(Routine)
        .filter(Routine.id == routine_id, Routine.user_id == user.id)
        .first()
    )
    if not routine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='Routine not found'
        )
    return routine


def get_routine_detail(db: Session, user: User, routine_id: str) -> dict:
    routine = get_routine(db, user, routine_id)
    steps = (
        db.query(RoutineStep)
        .filter(RoutineStep.routine_id == routine.id)
        .order_by(RoutineStep.step_order.asc())
        .all()
    )
    today = datetime.now(timezone.utc).date()
    completions = (
        db.query(RoutineStepCompletion)
        .filter(
            RoutineStepCompletion.user_id == user.id,
            RoutineStepCompletion.completed_on == today,
            RoutineStepCompletion.routine_step_id.in_(
                [step.id for step in steps] or ['']
            ),
        )
        .all()
    )
    completed_ids = {item.routine_step_id for item in completions}
    step_responses = []
    for step in steps:
        step.is_completed_today = step.id in completed_ids  # type: ignore[attr-defined]
        step_responses.append(step)
    total_steps = len(steps)
    completed_steps = len(completed_ids)
    progress_pct = (
        round((completed_steps / total_steps) * 100, 2) if total_steps else 0.0
    )
    return {
        'routine': routine,
        'steps': step_responses,
        'completed_steps_today': completed_steps,
        'total_steps': total_steps,
        'progress_pct': progress_pct,
    }


def activate_routine(db: Session, user: User, routine_id: str) -> dict:
    """Activate a routine and deactivate all others for this user."""
    routine = get_routine(db, user, routine_id)

    # Deactivate all user's routines
    db.query(Routine).filter(Routine.user_id == user.id).update(
        {'is_active': False}
    )

    # Activate the target routine
    routine.is_active = True
    db.add(routine)
    db.commit()
    db.refresh(routine)

    return get_routine_detail(db, user, routine_id)


def complete_step(
    db: Session,
    user: User,
    routine_id: str,
    step_id: str,
    completed_on: date | None = None,
    notes: str | None = None,
) -> RoutineStepCompletion:
    routine = get_routine(db, user, routine_id)
    step = (
        db.query(RoutineStep)
        .filter(RoutineStep.id == step_id, RoutineStep.routine_id == routine.id)
        .first()
    )
    if not step:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Routine step not found',
        )
    target_day = completed_on or datetime.now(timezone.utc).date()
    completion = (
        db.query(RoutineStepCompletion)
        .filter(
            RoutineStepCompletion.user_id == user.id,
            RoutineStepCompletion.routine_step_id == step.id,
            RoutineStepCompletion.completed_on == target_day,
        )
        .first()
    )
    if completion:
        return completion
    completion = RoutineStepCompletion(
        user_id=user.id,
        routine_step_id=step.id,
        completed_on=target_day,
        notes=notes,
    )
    db.add(completion)
    db.commit()
    db.refresh(completion)
    return completion


def _step_fields(step_data: dict) -> dict:
    """Maps a generated step to the columns of a routine step."""
    category = step_data['category']
    return {
        'step_name': step_data.get('step_name')
        or category.replace('_', ' ').title(),
        'step_category': category,
        'description': step_data['description'],
        'duration_seconds': step_data.get('duration_sec', 60),
        'tips': None,
        'frequency_note': step_data.get('frequency_note'),
        'caution_note': step_data.get('caution_note'),
        'product_note': step_data.get('product_note'),
    }


def _replace_steps(db: Session, routine: Routine, steps: list[dict]) -> None:
    """Writes the new steps and keeps the rows of steps that stay.

    A kept row keeps its completions, so a new scan does not clear the ticks.
    Old positions turn negative first, because a position must be unique
    within a routine.
    """
    old: dict[tuple, list[RoutineStep]] = {}
    for step in (
        db.query(RoutineStep)
        .filter(RoutineStep.routine_id == routine.id)
        .order_by(RoutineStep.step_order.asc())
    ):
        old.setdefault((step.step_name, step.step_category), []).append(step)
        step.step_order = -step.step_order
    db.flush()
    for index, step_data in enumerate(steps, start=1):
        fields = _step_fields(step_data)
        same = old.get((fields['step_name'], fields['step_category']))
        step = same.pop(0) if same else RoutineStep(routine_id=routine.id)
        step.step_order = index
        for name, value in fields.items():
            setattr(step, name, value)
        db.add(step)
    for leftovers in old.values():
        for step in leftovers:
            db.delete(step)


def regenerate_routine(db: Session, user: User, routine_id: str) -> dict:
    """Regenerate routine from knowledge base based on latest skin analysis."""
    routine = get_routine(db, user, routine_id)

    # Get latest analysis to extract problems
    latest_analysis = _latest_analysis_for_user(db, user)
    problems = _analysis_problems(latest_analysis)

    # Build routine from DB-backed condition KB first; fall back to legacy in-code KB.
    condition, steps = build_steps_from_condition_db(
        db, problems, routine.routine_type
    )
    if not steps:
        am_steps, pm_steps = build_routine_from_problems(
            problems, user.skin_type
        )
        steps = am_steps if routine.routine_type == 'morning' else pm_steps

    # Only let the LLM rewrite legacy fallback routines.
    # DB-backed condition KB already contains structured step instructions.
    problem_names = [p[0] for p in problems]
    if not condition:
        steps = personalize_routine_tips(
            steps, user.skin_type, problem_names, routine.routine_type
        )
    steps = sorted(
        steps,
        key=lambda step: (
            int(step.get('step_order') or 0),
            str(step.get('category') or ''),
        ),
    )
    upsert_user_routine_plan(db, user, condition, routine.routine_type, steps)

    _replace_steps(db, routine, steps)

    routine.is_ai_generated = True
    routine.updated_at = datetime.now(timezone.utc)
    if condition:
        routine.name = f'Lộ trình cho {condition.condition_vi}'
    db.add(routine)
    db.commit()
    return get_routine_detail(db, user, routine_id)
