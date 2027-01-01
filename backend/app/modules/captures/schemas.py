from __future__ import annotations

from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, model_validator


class CaptureCreateRequest(BaseModel):
    image_url: str
    thumbnail_url: str | None = None
    captured_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    capture_type: str = 'daily'
    lighting_score: float = Field(ge=0, le=100)
    focus_score: float = Field(ge=0, le=100)
    angle_score: float = Field(default=80, ge=0, le=100)
    notes: str | None = None


class CaptureResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    image_url: str
    thumbnail_url: str | None = None
    captured_at: datetime
    capture_type: str
    lighting_score: float
    focus_score: float
    angle_score: float
    is_analyzed: bool
    notes: str | None = None
    created_at: datetime
    quality_rejected: bool = False
    quality_reason: str | None = None


class QualityCheckResponse(BaseModel):
    focus_score: float
    lighting_score: float
    angle_score: float
    face_found: bool
    face_size_ratio: float
    rejected: bool
    rejection_reason: str | None


class AnalysisResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    capture_id: str
    user_id: str
    overall_score: int
    hydration_score: int
    brightness_score: int
    texture_score: int
    pores_score: int
    acne_score: int
    dark_spots_score: int
    wrinkle_score: int
    detected_zones: list[dict]
    ai_summary: str
    ai_recommendations: list[str]
    skin_age: int | None = None
    skin_type_detected: str | None = None
    analyzed_at: datetime
    model_version: str
    confidence_score: float
    heatmap_url: str | None = None
    zone_breakdown: dict
    created_at: datetime
    diseases: list[dict] = []

    # MACS composite indices (null for analyses before this feature)
    barrier_index:     int | None = None
    glow_index:        int | None = None
    smoothness_index:  int | None = None
    recovery_capacity: int | None = None

    # Derived scores computed from raw model fields
    oiliness: int = 0   # 100 - pores_score (higher pores = more oily)
    redness: int = 0    # 100 - brightness_score (lower brightness = more redness)
    dryness: int = 0    # 100 - hydration_score

    @model_validator(mode="after")
    def _compute_derived(self) -> "AnalysisResponse":
        self.oiliness = max(0, 100 - self.pores_score)
        self.redness = max(0, 100 - self.brightness_score)
        self.dryness = max(0, 100 - self.hydration_score)
        return self


class CaptureWithAnalysisResponse(BaseModel):
    capture: CaptureResponse
    analysis: AnalysisResponse | None = None
