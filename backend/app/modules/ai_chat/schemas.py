from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ChatSessionCreateRequest(BaseModel):
    title: str | None = None
    session_type: str = 'general'
    context_capture_id: str | None = None
    context_analysis_id: str | None = None
    context_product_id: str | None = None
    context_routine_id: str | None = None


class ChatMessageSendRequest(BaseModel):
    content: str
    attachments: list[dict] = []


class ChatSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    session_type: str
    context_capture_id: str | None = None
    context_analysis_id: str | None = None
    context_product_id: str | None = None
    context_routine_id: str | None = None
    is_active: bool
    created_at: datetime
    last_message_at: datetime


class ChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    session_id: str
    role: str
    content: str
    message_type: str
    attachments: list[dict] = []
    metadata_json: dict = {}
    created_at: datetime


class ChatSessionDetailResponse(BaseModel):
    session: ChatSessionResponse
    messages: list[ChatMessageResponse]
