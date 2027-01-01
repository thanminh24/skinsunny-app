from __future__ import annotations

import datetime
from collections import Counter
from statistics import mean

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.modules.admin.models import AdminAccessEvent
from app.modules.ai_chat.chat_engine import _TOPIC_CLUSTERS
from app.modules.ai_chat.models import AIChatMessage
from app.modules.captures.models import SkinAnalysis
from app.modules.routines.models import (
    Routine,
    RoutineStep,
    RoutineStepCompletion,
)
from app.modules.surveys.models import SurveyResponse
from app.modules.users.models import User

UX_KEYS = {
    'analysis_ease',
    'result_understanding',
    'routine_usefulness',
    'routine_completion',
    'satisfaction_score',
    'return_intention',
}


def _is_ux_survey(answers: dict | None) -> bool:
    if not answers:
        return False
    return bool(UX_KEYS & set(answers.keys()))


def _distribution(answers_list: list[dict], field: str) -> dict[str, int]:
    vals = [str(a[field]) for a in answers_list if a.get(field)]
    return dict(Counter(vals))


def build_ux_analytics(db: Session) -> dict:
    all_surveys = db.query(SurveyResponse).all()
    ux_surveys = [s for s in all_surveys if _is_ux_survey(s.answers)]
    total = len(ux_surveys)

    empty = {
        'total_responses': 0,
        'unique_users': 0,
        'avg_satisfaction_score': 0.0,
        'satisfaction_score_distribution': {},
        'return_intention_distribution': {},
        'analysis_ease_distribution': {},
        'result_understanding_distribution': {},
        'routine_usefulness_distribution': {},
        'routine_completion_distribution': {},
        'weekly_trend': [],
        'recent_responses': [],
    }
    if total == 0:
        return empty

    answers_list = [s.answers for s in ux_surveys if s.answers]
    unique_users = len({s.user_id for s in ux_surveys})

    sat_vals = [
        float(a['satisfaction_score'])
        for a in answers_list
        if isinstance(a.get('satisfaction_score'), (int, float))
    ]
    avg_sat = round(mean(sat_vals), 2) if sat_vals else 0.0

    weekly_counts: dict[str, list[float]] = {}
    for survey in ux_surveys:
        if survey.answers and survey.week_label:
            value = survey.answers.get('satisfaction_score')
            if isinstance(value, (int, float)):
                weekly_counts.setdefault(survey.week_label, []).append(
                    float(value)
                )

    weekly_trend = [
        {'week': week, 'avg': round(mean(values), 2), 'count': len(values)}
        for week, values in sorted(weekly_counts.items())
    ][-12:]

    recent = sorted(ux_surveys, key=lambda s: s.created_at, reverse=True)
    recent_responses = [
        {
            'id': survey.id,
            'week_label': survey.week_label,
            'satisfaction_score': survey.answers.get('satisfaction_score')
            if survey.answers
            else None,
            'return_intention': survey.answers.get('return_intention')
            if survey.answers
            else None,
            'analysis_ease': survey.answers.get('analysis_ease')
            if survey.answers
            else None,
            'created_at': survey.created_at.isoformat(),
        }
        for survey in recent
    ]

    return {
        'total_responses': total,
        'unique_users': unique_users,
        'avg_satisfaction_score': avg_sat,
        'satisfaction_score_distribution': _distribution(
            answers_list, 'satisfaction_score'
        ),
        'return_intention_distribution': _distribution(
            answers_list, 'return_intention'
        ),
        'analysis_ease_distribution': _distribution(
            answers_list, 'analysis_ease'
        ),
        'result_understanding_distribution': _distribution(
            answers_list, 'result_understanding'
        ),
        'routine_usefulness_distribution': _distribution(
            answers_list, 'routine_usefulness'
        ),
        'routine_completion_distribution': _distribution(
            answers_list, 'routine_completion'
        ),
        'weekly_trend': weekly_trend,
        'recent_responses': recent_responses,
    }


def _routine_completion_rate(
    db: Session, today: datetime.date, cutoff_date: datetime.date
) -> float:
    active_steps = (
        db.query(RoutineStep.id, Routine.created_at)
        .join(Routine, RoutineStep.routine_id == Routine.id)
        .filter(Routine.is_active == True)
        .all()
    )
    expected = 0
    for _step_id, routine_created_at in active_steps:
        start_date = cutoff_date
        if routine_created_at:
            created_date = routine_created_at.date()
            start_date = max(start_date, created_date)
        if start_date <= today:
            expected += (today - start_date).days + 1
    if expected == 0:
        return 0.0

    completed_rows = (
        db.query(
            RoutineStepCompletion.routine_step_id,
            RoutineStepCompletion.completed_on,
        )
        .join(
            RoutineStep, RoutineStepCompletion.routine_step_id == RoutineStep.id
        )
        .join(Routine, RoutineStep.routine_id == Routine.id)
        .filter(
            Routine.is_active == True,
            RoutineStepCompletion.completed_on >= cutoff_date,
            RoutineStepCompletion.completed_on <= today,
        )
        .distinct()
        .subquery()
    )
    completed = db.query(func.count()).select_from(completed_rows).scalar() or 0
    return round(min(100.0, (completed / expected) * 100), 1)


def _growth_stats(db: Session) -> dict:
    total_registered = db.query(User).filter(User.is_admin.is_(False)).count()
    paid_users = (
        db.query(User)
        .filter(User.is_admin.is_(False), User.plan_type == 'pro')
        .count()
    )
    free_users = (
        db.query(User)
        .filter(
            User.is_admin.is_(False), User.plan_type.notin_(['pro', 'admin'])
        )
        .count()
    )
    conversion_base = paid_users + free_users
    conversion_rate = (
        round((paid_users / conversion_base * 100), 1)
        if conversion_base > 0
        else 0.0
    )
    total_access = (
        db.query(
            func.coalesce(func.sum(AdminAccessEvent.count_value), 0)
        ).scalar()
        or 0
    )

    return {
        'total_registered': total_registered,
        'paid_users': paid_users,
        'free_users': free_users,
        'conversion_rate': conversion_rate,
        'total_visits': int(total_access),
    }


def build_status_report(db: Session) -> dict:
    now = datetime.datetime.now(datetime.timezone.utc)
    cutoff_30d = now - datetime.timedelta(days=30)
    today = now.date()
    cutoff_date = cutoff_30d.date()

    analyses = (
        db.query(SkinAnalysis).order_by(SkinAnalysis.analyzed_at.asc()).all()
    )
    total_scans = len({analysis.user_id for analysis in analyses})

    weekly_scan_raw: dict[str, list[SkinAnalysis]] = {}
    for analysis in analyses:
        if analysis.analyzed_at:
            week = analysis.analyzed_at.strftime('%G-W%V')
            weekly_scan_raw.setdefault(week, []).append(analysis)

    weekly_scan_trend = [
        {
            'week': week,
            'count': len(items),
            'avg_overall': round(mean(item.overall_score for item in items), 1),
            'avg_hydration': round(
                mean(item.hydration_score for item in items), 1
            ),
            'avg_acne': round(mean(item.acne_score for item in items), 1),
            'avg_texture': round(mean(item.texture_score for item in items), 1),
        }
        for week, items in sorted(weekly_scan_raw.items())
    ][-12:]

    recent_analyses = [
        analysis
        for analysis in analyses
        if analysis.analyzed_at and analysis.analyzed_at >= cutoff_30d
    ]
    if recent_analyses:
        last_month_avg_scores = {
            'count': len({analysis.user_id for analysis in recent_analyses}),
            'overall': round(
                mean(analysis.overall_score for analysis in recent_analyses), 1
            ),
            'hydration': round(
                mean(analysis.hydration_score for analysis in recent_analyses),
                1,
            ),
            'acne': round(
                mean(analysis.acne_score for analysis in recent_analyses), 1
            ),
            'texture': round(
                mean(analysis.texture_score for analysis in recent_analyses), 1
            ),
        }
    else:
        last_month_avg_scores = {
            'count': 0,
            'overall': 0.0,
            'hydration': 0.0,
            'acne': 0.0,
            'texture': 0.0,
        }

    user_messages = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.role == 'user')
        .order_by(AIChatMessage.created_at.asc())
        .all()
    )

    topic_counts: dict[str, int] = {topic: 0 for topic in _TOPIC_CLUSTERS}
    weekly_topics: dict[str, dict[str, int]] = {}

    for message in user_messages:
        lower = message.content.lower()
        matched = [
            topic
            for topic, keywords in _TOPIC_CLUSTERS.items()
            if any(keyword in lower for keyword in keywords)
        ]
        week = (
            message.created_at.strftime('%G-W%V')
            if message.created_at
            else None
        )
        for topic in matched:
            topic_counts[topic] += 1
            if week:
                weekly_topics.setdefault(week, {}).setdefault(topic, 0)
                weekly_topics[week][topic] += 1

    weekly_topic_trend = [
        {'week': week, **weekly_topics[week]}
        for week in sorted(weekly_topics.keys())[-4:]
    ]

    return {
        'total_scans': total_scans,
        'weekly_scan_trend': weekly_scan_trend,
        'last_month_avg_scores': last_month_avg_scores,
        'routine_completion_rate': _routine_completion_rate(
            db, today, cutoff_date
        ),
        'topic_distribution': {
            key: value for key, value in topic_counts.items() if value > 0
        },
        'weekly_topic_trend': weekly_topic_trend,
        'growth_stats': _growth_stats(db),
    }
