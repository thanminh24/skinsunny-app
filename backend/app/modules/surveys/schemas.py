from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class SurveySubmitRequest(BaseModel):
    answers: dict[str, Any] = Field(
        default_factory=lambda: {
            "satisfaction": 3,
            "routine_follow": 3,
            "skin_concern": "",
            "improvement": "",
            "product_reaction": "",
            "note": None,
        }
    )


class SurveyResponseOut(BaseModel):
    id: str
    user_id: str
    week_label: str
    answers: dict
    ai_tip: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
