from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.ai_chat.chat_engine import generate_reply
from app.modules.ai_chat.models import AIChatMessage, AIChatSession
from app.modules.captures.models import SkinAnalysis
from app.modules.products.service import get_product
from app.modules.routines.condition_kb import (
    build_condition_context,
    normalize_condition_code,
)
from app.modules.routines.models import Routine, SkinCondition, UserRoutinePlan
from app.modules.users.models import User


def list_sessions(db: Session, user: User) -> list[AIChatSession]:
    return (
        db.query(AIChatSession)
        .filter(AIChatSession.user_id == user.id)
        .order_by(AIChatSession.last_message_at.desc())
        .all()
    )


def create_session(db: Session, user: User, data: dict) -> AIChatSession:
    payload = dict(data)
    title = payload.pop('title', None) or 'SkinSunny AI Session'
    context_product_id = payload.get('context_product_id')
    if context_product_id:
        get_product(db, context_product_id, user)
    payload.setdefault('last_message_at', datetime.now(timezone.utc))
    session = AIChatSession(user_id=user.id, title=title, **payload)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def get_session(db: Session, user: User, session_id: str) -> AIChatSession:
    session = (
        db.query(AIChatSession)
        .filter(
            AIChatSession.id == session_id, AIChatSession.user_id == user.id
        )
        .first()
    )
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Chat session not found',
        )
    return session


def get_messages(db: Session, session_id: str) -> list[AIChatMessage]:
    return (
        db.query(AIChatMessage)
        .filter(AIChatMessage.session_id == session_id)
        .order_by(AIChatMessage.created_at.asc())
        .all()
    )


_HISTORY_WINDOW = 10  # number of recent turns (user+assistant pairs) to include


def send_message(
    db: Session,
    user: User,
    session_id: str,
    content: str,
    attachments: list[dict] | None = None,
) -> tuple[AIChatMessage, AIChatMessage]:
    session = get_session(db, user, session_id)

    # Load recent history before adding the new user message
    recent = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.session_id == session.id)
        .order_by(AIChatMessage.created_at.desc())
        .limit(_HISTORY_WINDOW * 2)
        .all()
    )
    history = [{'role': m.role, 'content': m.content} for m in reversed(recent)]

    user_message = AIChatMessage(
        session_id=session.id,
        role='user',
        content=content,
        message_type='text',
        attachments=attachments or [],
        metadata_json={},
    )
    db.add(user_message)
    db.flush()

    context = _build_routine_chat_context(db, user)
    if session.context_product_id:
        try:
            product = get_product(db, session.context_product_id, user)
        except HTTPException:
            product = None
        if product:
            context['product_name'] = product.name
    if session.context_routine_id:
        routine = db.get(Routine, session.context_routine_id)
        if routine:
            context['routine_name'] = routine.name

    reply_text, message_type = generate_reply(
        user, content, context, history=history
    )
    assistant_message = AIChatMessage(
        session_id=session.id,
        role='assistant',
        content=reply_text,
        message_type=message_type,
        attachments=[],
        metadata_json={
            'suggested_questions': [
                'Routine nào phù hợp?',
                'Sản phẩm nào nên tránh?',
                'So sánh tiến trình 7 ngày?',
            ]
        },
    )
    session.last_message_at = datetime.now(timezone.utc)
    if session.title == 'SkinSunny AI Session':
        session.title = content[:50]
    db.add_all([assistant_message, session])
    db.commit()
    db.refresh(user_message)
    db.refresh(assistant_message)
    return user_message, assistant_message


def _build_routine_chat_context(db: Session, user: User) -> dict:
    context: dict = {}
    plan = db.get(UserRoutinePlan, user.id)
    if plan and plan.routine_json:
        context['custom_routine_context'] = plan.routine_json
        context['top_problems'] = (
            [plan.condition_code] if plan.condition_code else []
        )
        return context

    latest_analysis = (
        db.query(SkinAnalysis)
        .filter(SkinAnalysis.user_id == user.id)
        .order_by(SkinAnalysis.analyzed_at.desc())
        .first()
    )
    condition_code = None
    if latest_analysis and latest_analysis.zone_breakdown:
        top1 = latest_analysis.zone_breakdown.get('model_details', {}).get(
            'face_condition_top1', {}
        )
        if top1:
            condition_code = normalize_condition_code(next(iter(top1.keys())))

    if not condition_code and user.skin_concerns:
        concern = user.skin_concerns[0].lower()
        if 'mụn' in concern or 'acne' in concern:
            condition_code = 'HORMONAL_ACNE'
        elif 'thâm' in concern or 'nám' in concern:
            condition_code = 'DARK_SPOTS_ON_FACE'
        elif 'khô' in concern:
            condition_code = 'DRY_SKIN'
        elif 'dầu' in concern:
            condition_code = 'OILY_SKIN'

    if condition_code and db.get(SkinCondition, condition_code):
        context['condition_kb_context'] = build_condition_context(
            db, condition_code
        )
        context['top_problems'] = [condition_code]
    return context
