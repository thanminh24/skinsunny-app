from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, model_validator


class HistoryTimelineEntry(BaseModel):
    capture_id: str
    captured_at: datetime
    thumbnail_url: str | None = None
    overall_score: int | None = None
    notes: str | None = None
    acne_score: int | None = None
    oiliness: int | None = None
    redness: int | None = None
    texture_score: int | None = None


class ComparisonMetricDelta(BaseModel):
    name: str
    left: int
    right: int
    delta: int


class HistoryComparisonResponse(BaseModel):
    left_capture_id: str
    right_capture_id: str
    metrics: list[ComparisonMetricDelta]
    ai_comment: str


class ChartPointResponse(BaseModel):
    recorded_at: datetime
    overall_score: int
    hydration_score: int
    brightness_score: int
    texture_score: int
    acne_score: int
    dark_spots_score: int
    pores_score: int
    period_label: str
    # Computed aliases for frontend mapping
    dryness: int = Field(default=0)
    oiliness: int = Field(default=0)
    redness: int = Field(default=0)

    @model_validator(mode='after')
    def compute_aliases(self) -> 'ChartPointResponse':
        self.dryness = 100 - self.hydration_score
        self.oiliness = max(0, 100 - self.pores_score)
        self.redness = max(0, 100 - self.brightness_score)
        return self
