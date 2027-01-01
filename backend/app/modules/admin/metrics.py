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


WEEK_FORMAT = '%G-W%V'
REPORT_DAYS = 30
SCAN_TREND_WEEKS = 12
TOPIC_TREND_WEEKS = 4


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


def _average(analyses: list[SkinAnalysis], score: str) -> float:
    if not analyses:
        return 0.0
    return round(mean(getattr(item, score) for item in analyses), 1)


def _weekly_scans(analyses: list[SkinAnalysis]) -> list[dict]:
    """Counts scans and averages scores for each of the last weeks."""
    weeks: dict[str, list[SkinAnalysis]] = {}
    for analysis in analyses:
        if analysis.analyzed_at:
            week = analysis.analyzed_at.strftime(WEEK_FORMAT)
            weeks.setdefault(week, []).append(analysis)
    trend = [
        {
            'week': week,
            'count': len(items),
            'avg_overall': _average(items, 'overall_score'),
            'avg_hydration': _average(items, 'hydration_score'),
            'avg_acne': _average(items, 'acne_score'),
            'avg_texture': _average(items, 'texture_score'),
        }
        for week, items in sorted(weeks.items())
    ]
    return trend[-SCAN_TREND_WEEKS:]


def _average_scores(analyses: list[SkinAnalysis]) -> dict:
    return {
        'count': len({analysis.user_id for analysis in analyses}),
        'overall': _average(analyses, 'overall_score'),
        'hydration': _average(analyses, 'hydration_score'),
        'acne': _average(analyses, 'acne_score'),
        'texture': _average(analyses, 'texture_score'),
    }


def _message_topics(content: str) -> list[str]:
    lower = content.lower()
    return [
        topic
        for topic, keywords in _TOPIC_CLUSTERS.items()
        if any(keyword in lower for keyword in keywords)
    ]


def _chat_topics(db: Session) -> tuple[dict[str, int], list[dict]]:
    """Counts what users ask about, in total and for the last weeks."""
    messages = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.role == 'user')
        .order_by(AIChatMessage.created_at.asc())
        .all()
    )
    totals: Counter[str] = Counter()
    weeks: dict[str, Counter[str]] = {}
    for message in messages:
        topics = _message_topics(message.content)
        totals.update(topics)
        if topics and message.created_at:
            week = message.created_at.strftime(WEEK_FORMAT)
            weeks.setdefault(week, Counter()).update(topics)
    trend = [
        {'week': week, **weeks[week]}
        for week in sorted(weeks)[-TOPIC_TREND_WEEKS:]
    ]
    ordered = {t: totals[t] for t in _TOPIC_CLUSTERS if totals[t]}
    return ordered, trend


def build_status_report(db: Session) -> dict:
    """Collects the numbers of the admin's status page."""
    now = datetime.datetime.now(datetime.timezone.utc)
    cutoff = now - datetime.timedelta(days=REPORT_DAYS)
    analyses = (
        db.query(SkinAnalysis).order_by(SkinAnalysis.analyzed_at.asc()).all()
    )
    recent = [a for a in analyses if a.analyzed_at and a.analyzed_at >= cutoff]
    topics, topic_trend = _chat_topics(db)
    return {
        'total_scans': len({analysis.user_id for analysis in analyses}),
        'weekly_scan_trend': _weekly_scans(analyses),
        'last_month_avg_scores': _average_scores(recent),
        'routine_completion_rate': _routine_completion_rate(
            db, now.date(), cutoff.date()
        ),
        'topic_distribution': topics,
        'weekly_topic_trend': topic_trend,
        'growth_stats': _growth_stats(db),
    }
