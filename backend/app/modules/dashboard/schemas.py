from __future__ import annotations

from pydantic import BaseModel

from app.modules.captures.schemas import AnalysisResponse, CaptureResponse
from app.modules.routines.schemas import RoutineResponse, RoutineStepResponse
from app.modules.users.schemas import UserResponse


class DashboardResponse(BaseModel):
    user: UserResponse
    unread_notifications: int
    today_capture: CaptureResponse | None = None
    latest_analysis: AnalysisResponse | None = None
    streak_days: int
    badge: str
    routine_today: dict
    ai_tip_of_day: str
    quick_actions: list[dict]
