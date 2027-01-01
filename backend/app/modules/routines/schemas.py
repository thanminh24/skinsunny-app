from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


def _execution_steps_from_text(value: str | None) -> list[str]:
    text = (value or '').strip()
    if not text:
        return []
    text = text.replace('\r\n', '\n')
    for prefix in ('Cách dùng:', 'Cách thực hiện:'):
        if text.lower().startswith(prefix.lower()):
            text = text[len(prefix) :].strip()
    raw_items: list[str] = []
    for line in text.split('\n'):
        cleaned = line.strip().lstrip('-•*0123456789. ').strip()
        if cleaned:
            raw_items.append(cleaned)
    if len(raw_items) <= 1:
        raw_items = [
            item.strip()
            for item in text.replace('. ', '.\n').split('\n')
            if item.strip()
        ]
    return [item.rstrip('.') for item in raw_items if item.rstrip('.')]


class RoutineStepCreateRequest(BaseModel):
    step_order: int
    step_name: str
    step_category: str | None = None
    description: str | None = None
    duration_seconds: int | None = None
    product_id: str | None = None
    icon_name: str | None = None
    tips: str | None = None
    frequency_note: str | None = None
    caution_note: str | None = None
    product_note: str | None = None
    media_url: str | None = None


class RoutineCreateRequest(BaseModel):
    name: str
    routine_type: str
    skin_type_target: str | None = None
    is_ai_generated: bool = False
    steps: list[RoutineStepCreateRequest]


class RoutineStepResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    routine_id: str
    step_order: int
    step_name: str
    step_category: str | None = None
    description: str | None = None
    duration_seconds: int | None = None
    product_id: str | None = None
    icon_name: str | None = None
    tips: str | None = None
    frequency_note: str | None = None
    caution_note: str | None = None
    product_note: str | None = None
    media_url: str | None = None
    created_at: datetime
    updated_at: datetime
    is_completed_today: bool = False
    execution_steps: list[str] = Field(default_factory=list)

    @model_validator(mode='after')
    def fill_execution_steps(self) -> 'RoutineStepResponse':
        if not self.execution_steps:
            self.execution_steps = _execution_steps_from_text(self.description)
        return self


class RoutineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    routine_type: str
    skin_type_target: str | None = None
    is_active: bool
    is_ai_generated: bool
    created_at: datetime
    updated_at: datetime


class RoutineDetailResponse(BaseModel):
    routine: RoutineResponse
    steps: list[RoutineStepResponse]
    completed_steps_today: int
    total_steps: int
    progress_pct: float


class CompleteStepRequest(BaseModel):
    completed_on: date | None = None
    notes: str | None = None
