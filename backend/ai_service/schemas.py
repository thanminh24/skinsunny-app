from __future__ import annotations

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    image_b64: str
    image_format: str = Field(default='jpeg', pattern='^(jpeg|png|webp)$')
    capture_id: str
    user_id: str
    run_segmentation: bool = True
    run_classification: bool = True


class AcneRegion(BaseModel):
    x: int
    y: int
    w: int
    h: int
    centroid_x: float
    centroid_y: float
    area: float


class AnalyzeResponse(BaseModel):
    acne_regions: list[AcneRegion]
    acne_area_ratio: float
    overlay_image_b64: str | None

    face_problems: dict[str, float]
    top_problem: str
    top_confidence: float

    acne_severity_label: str
    acne_severity_confidence: float

    notes: list[str]
