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


def _compute_capture_streak(captures: list[SkinCapture]) -> int:
    if not captures:
        return 0
    unique_days = sorted(
        {
            capture.captured_at.astimezone(timezone.utc).date()
            if capture.captured_at.tzinfo
            else capture.captured_at.date()
            for capture in captures
        },
        reverse=True,
    )
    streak = 0
    current = datetime.now(timezone.utc).date()
    for day in unique_days:
        if day == current or day == current - timedelta(days=streak):
            streak += 1
            current = day
        else:
            break
    return streak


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


def home_summary(db: Session, user: User) -> dict:
    captures = (
        diary_captures_query(db, user)
        .order_by(SkinCapture.captured_at.desc())
        .limit(30)
        .all()
    )
    today = datetime.now(timezone.utc).date()
    today_capture = next(
        (
            capture
            for capture in captures
            if (
                capture.captured_at.astimezone(timezone.utc).date()
                if capture.captured_at.tzinfo
                else capture.captured_at.date()
            )
            == today
        ),
        None,
    )
    latest_analysis = (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.user_id == user.id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )
    streak_days = _compute_capture_streak(captures)
    badge = 'Newbie'
    if streak_days >= 30:
        badge = 'Legend'
    elif streak_days >= 14:
        badge = 'Consistency Pro'
    elif streak_days >= 7:
        badge = 'Skin Tracker'

    routines = (
        db.query(Routine)
        .filter(Routine.user_id == user.id, Routine.is_active.is_(True))
        .order_by(Routine.updated_at.desc())
        .all()
    )
    today = datetime.now(timezone.utc).date()
    routine_payload = {
        'progress_pct': 0.0,
        'next_step': None,
        'routine_name': None,
    }
    if routines:
        routine = routines[0]
        steps = (
            db.query(RoutineStep)
            .filter(RoutineStep.routine_id == routine.id)
            .order_by(RoutineStep.step_order.asc())
            .all()
        )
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
        next_step = next(
            (step.step_name for step in steps if step.id not in completed_ids),
            None,
        )
        routine_payload = {
            'routine_id': routine.id,
            'routine_name': routine.name,
            'progress_pct': round((len(completed_ids) / len(steps)) * 100, 2)
            if steps
            else 0.0,
            'next_step': next_step,
        }

    unread_notifications = (
        db.query(func.count(NotificationLog.id))
        .filter(
            NotificationLog.user_id == user.id,
            NotificationLog.is_read.is_(False),
        )
        .scalar()
        or 0
    )
    tip = get_ai_tip_of_day(user, latest_analysis)
    return {
        'user': user,
        'unread_notifications': int(unread_notifications),
        'today_capture': today_capture,
        'latest_analysis': latest_analysis,
        'streak_days': streak_days,
        'badge': badge,
        'routine_today': routine_payload,
        'ai_tip_of_day': tip,
        'quick_actions': [
            {'label': 'Chụp ảnh', 'route': '/camera'},
            {'label': 'Chat AI', 'route': '/chat'},
            {'label': 'Scan sản phẩm', 'route': '/product-analysis'},
            {'label': 'Xem routine', 'route': '/routine'},
        ],
    }
