from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.llm_client import chat as llm_chat
from app.modules.captures.models import SkinAnalysis, SkinCapture
from app.modules.captures.service import diary_captures_query
from app.modules.notifications.models import NotificationLog
from app.modules.routines.models import (
    Routine,
    RoutineStep,
    RoutineStepCompletion,
)
from app.modules.users.models import User

_TIP_CACHE: dict[str, str] = {}


BADGES = ((30, 'Legend'), (14, 'Consistency Pro'), (7, 'Skin Tracker'))
QUICK_ACTIONS = [
    {'label': 'Chụp ảnh', 'route': '/camera'},
    {'label': 'Chat AI', 'route': '/chat'},
    {'label': 'Scan sản phẩm', 'route': '/product-analysis'},
    {'label': 'Xem routine', 'route': '/routine'},
]


def count_streak(days: set[date], today: date) -> int:
    """Count days in a row, ending today or yesterday."""
    day = today if today in days else today - timedelta(days=1)
    streak = 0
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    return streak


def _compute_capture_streak(captures: list[SkinCapture]) -> int:
    days = {
        capture.captured_at.astimezone(timezone.utc).date()
        if capture.captured_at.tzinfo
        else capture.captured_at.date()
        for capture in captures
    }
    return count_streak(days, datetime.now(timezone.utc).date())


def get_ai_tip_of_day(user: User, latest_analysis: SkinAnalysis | None) -> str:
    """Get AI-generated daily skincare tip. Cached per user per day."""
    cache_key = f'tip_{user.id}_{date.today().isoformat()}'
    cached = _TIP_CACHE.get(cache_key)
    if cached:
        return cached

    if not settings.openrouter_enabled or not latest_analysis:
        tip = _static_tip_fallback(user)
        _TIP_CACHE[cache_key] = tip
        return tip

    try:
        top_problem = _get_top_problem(latest_analysis)
        prompt = (
            f'Da {user.skin_type or "thường"}, vấn đề chính: {top_problem}. '
            f'Cho 1 tip skincare ngắn gọn (≤80 ký tự) bằng tiếng Việt. Chỉ trả tip, không giải thích.'
        )
        tip = llm_chat(
            messages=[{'role': 'user', 'content': prompt}],
            temperature=0.5,
            max_tokens=80,
        ).strip()
    except Exception:
        tip = _static_tip_fallback(user)

    _TIP_CACHE[cache_key] = tip
    return tip


def _get_top_problem(analysis: SkinAnalysis) -> str:
    md = (
        analysis.zone_breakdown.get('model_details', {})
        if analysis.zone_breakdown
        else {}
    )
    top1 = md.get('face_condition_top1', {})
    if top1:
        return list(top1.keys())[0].replace('_', ' ').title()
    return 'không xác định'


def _static_tip_fallback(user: User) -> str:
    tip = f'Da {user.skin_type or "chưa xác định"}: ưu tiên giữ ánh sáng chụp ổn định và đừng đổi routine quá nhanh nếu đang theo dõi tiến trình.'
    if user.skin_concerns:
        tip += f' Hôm nay hãy tập trung vào concern chính: {user.skin_concerns[0]}.'
    return tip


def _today_capture(
    captures: list[SkinCapture], today: date
) -> SkinCapture | None:
    for capture in captures:
        taken = capture.captured_at
        if taken.tzinfo:
            taken = taken.astimezone(timezone.utc)
        if taken.date() == today:
            return capture
    return None


def _badge(streak_days: int) -> str:
    for days, name in BADGES:
        if streak_days >= days:
            return name
    return 'Newbie'


def _routine_today(db: Session, user: User, today: date) -> dict:
    """Shows how far the newest active routine is done today."""
    routine = (
        db.query(Routine)
        .filter(Routine.user_id == user.id, Routine.is_active.is_(True))
        .order_by(Routine.updated_at.desc())
        .first()
    )
    if not routine:
        return {'progress_pct': 0.0, 'next_step': None, 'routine_name': None}
    steps = (
        db.query(RoutineStep)
        .filter(RoutineStep.routine_id == routine.id)
        .order_by(RoutineStep.step_order.asc())
        .all()
    )
    completions = (
        db.query(RoutineStepCompletion.routine_step_id)
        .filter(
            RoutineStepCompletion.user_id == user.id,
            RoutineStepCompletion.completed_on == today,
            RoutineStepCompletion.routine_step_id.in_([s.id for s in steps]),
        )
        .all()
    )
    done = {row.routine_step_id for row in completions}
    left = [step.step_name for step in steps if step.id not in done]
    return {
        'routine_id': routine.id,
        'routine_name': routine.name,
        'progress_pct': round(len(done) / len(steps) * 100, 2)
        if steps
        else 0.0,
        'next_step': left[0] if left else None,
    }


def _unread_notifications(db: Session, user: User) -> int:
    return (
        db.query(func.count(NotificationLog.id))
        .filter(
            NotificationLog.user_id == user.id,
            NotificationLog.is_read.is_(False),
        )
        .scalar()
        or 0
    )


def home_summary(db: Session, user: User) -> dict:
    """Collects everything the home page shows."""
    captures = (
        diary_captures_query(db, user)
        .order_by(SkinCapture.captured_at.desc())
        .limit(30)
        .all()
    )
    latest_analysis = (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.user_id == user.id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )
    today = datetime.now(timezone.utc).date()
    streak_days = _compute_capture_streak(captures)
    return {
        'user': user,
        'unread_notifications': _unread_notifications(db, user),
        'today_capture': _today_capture(captures, today),
        'latest_analysis': latest_analysis,
        'streak_days': streak_days,
        'badge': _badge(streak_days),
        'routine_today': _routine_today(db, user, today),
        'ai_tip_of_day': get_ai_tip_of_day(user, latest_analysis),
        'quick_actions': QUICK_ACTIONS,
    }
