from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.surveys.models import SurveyResponse
from app.modules.users.models import User

logger = logging.getLogger(__name__)


def _normalize_skin_types(value) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip().lower() for item in value if str(item).strip()]


def _sync_user_skin_types_from_answers(user: User, answers: dict) -> None:
    skin_types = _normalize_skin_types(answers.get('skin_types'))
    if not skin_types:
        return
    user.skin_types = skin_types
    user.skin_type = skin_types[0]


def _get_week_label() -> str:
    now = datetime.now(timezone.utc)
    return now.strftime('%Y-W%W')


def _generate_ai_tip(answers: dict) -> str | None:
    """Call LLM for a personalized tip. Returns None on failure."""
    if not settings.openrouter_enabled:
        return None
    try:
        from app.core.llm_client import chat

        satisfaction = answers.get('satisfaction', 3)
        concern = answers.get('skin_concern', '')
        improvement = answers.get('improvement', '')
        routine_follow = answers.get('routine_follow', 3)
        skipped_step = answers.get('routine_steps_skipped', '')
        lifestyle = answers.get('lifestyle_factors', [])
        lifestyle_str = (
            ', '.join(lifestyle)
            if isinstance(lifestyle, list)
            else str(lifestyle)
        )
        product_reaction = answers.get('product_reaction', '')

        messages = [
            {
                'role': 'system',
                'content': (
                    'Bạn là chuyên gia skincare. Dựa trên check-in hằng tuần của user, '
                    'đưa ra MỘT mẹo skincare cụ thể, có thể thực hiện ngay, bằng tiếng Việt đầy đủ dấu. '
                    'Tối đa 3 câu. Không dùng bullet, không chào hỏi. '
                    'Tập trung vào vấn đề da, routine và yếu tố lối sống của user. '
                    'QUAN TRỌNG: Sử dụng đầy đủ dấu tiếng Việt (tất cả thanh điệu và dấu phụ).'
                ),
            },
            {
                'role': 'user',
                'content': (
                    f'Hài lòng: {satisfaction}/5. Vấn đề da: {concern}. '
                    f'Tuân thủ routine: {routine_follow}/5. Bước hay bỏ qua: {skipped_step}. '
                    f'Yếu tố lối sống: {lifestyle_str}. Phản ứng sản phẩm: {product_reaction}. '
                    f'Cải thiện: {improvement}.'
                ),
            },
        ]
        return chat(messages=messages, temperature=0.5, max_tokens=100)
    except Exception as exc:
        logger.warning(f'Survey AI tip generation failed: {exc}')
        return None


def submit_survey(db: Session, user: User, answers: dict) -> SurveyResponse:
    week_label = _get_week_label()
    _sync_user_skin_types_from_answers(user, answers)
    user.onboarding_completed = True

    # Rate limit: 1 per user per week
    existing = (
        db.query(SurveyResponse)
        .filter(
            SurveyResponse.user_id == user.id,
            SurveyResponse.week_label == week_label,
        )
        .first()
    )
    if existing:
        existing.answers = {**existing.answers, **answers}
        existing.ai_tip = _generate_ai_tip(existing.answers)
        db.add_all([existing, user])
        db.commit()
        db.refresh(existing)
        return existing

    survey = SurveyResponse(
        user_id=user.id,
        week_label=week_label,
        answers=answers,
        ai_tip=_generate_ai_tip(answers),
    )
    db.add_all([survey, user])
    db.commit()
    db.refresh(survey)
    return survey


def get_latest_survey(db: Session, user: User) -> SurveyResponse | None:
    return (
        db.query(SurveyResponse)
        .filter(SurveyResponse.user_id == user.id)
        .order_by(SurveyResponse.created_at.desc())
        .first()
    )
