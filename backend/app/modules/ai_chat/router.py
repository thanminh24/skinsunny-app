from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.limiter import limiter
from app.modules.ai_chat.schemas import (
    ChatMessageResponse,
    ChatMessageSendRequest,
    ChatSessionCreateRequest,
    ChatSessionDetailResponse,
    ChatSessionResponse,
)
from app.modules.ai_chat.service import (
    create_session,
    get_messages,
    get_session,
    list_sessions,
    send_message,
)
from app.modules.users.models import User

router = APIRouter(prefix='/chat', tags=['ai-chat'])


@router.get('/sessions', response_model=list[ChatSessionResponse])
def get_chat_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ChatSessionResponse]:
    return list_sessions(db, current_user)


@router.post('/sessions', response_model=ChatSessionResponse)
def post_chat_session(
    payload: ChatSessionCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatSessionResponse:
    return create_session(
        db, current_user, payload.model_dump(exclude_none=True)
    )


@router.get('/sessions/{session_id}', response_model=ChatSessionDetailResponse)
def read_chat_session(
    session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatSessionDetailResponse:
    session = get_session(db, current_user, session_id)
    messages = get_messages(db, session.id)
    return ChatSessionDetailResponse(session=session, messages=messages)


@router.post(
    '/sessions/{session_id}/messages', response_model=list[ChatMessageResponse]
)
@limiter.limit('20/minute')
def post_chat_message(
    request: Request,
    session_id: str,
    payload: ChatMessageSendRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ChatMessageResponse]:
    user_message, assistant_message = send_message(
        db, current_user, session_id, payload.content, payload.attachments
    )
    return [user_message, assistant_message]
