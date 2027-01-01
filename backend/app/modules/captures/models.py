from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.database.base import Base, TimestampMixin, UUIDMixin


class SkinCapture(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'skin_captures'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    image_url: Mapped[str] = mapped_column(String(500))
    thumbnail_url: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    captured_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True
    )
    capture_type: Mapped[str] = mapped_column(String(32), default='daily')
    lighting_score: Mapped[float] = mapped_column(Float, default=0)
    focus_score: Mapped[float] = mapped_column(Float, default=0)
    angle_score: Mapped[float] = mapped_column(Float, default=0)
    is_analyzed: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    quality_rejected: Mapped[bool] = mapped_column(Boolean, default=False)
    quality_reason: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )


class SkinAnalysis(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'skin_analyses'
    __table_args__ = (
        UniqueConstraint('capture_id', name='uq_skin_analyses_capture_id'),
    )

    DISEASE_LABELS_VI = {
        'HORMONAL ACNE': 'Mụn nội tiết',
        'BLACKHEADS': 'Mụn đầu đen',
        'SEBACEOUS FILAMENTS': 'Sợi bã nhờn',
        'RAZOR BUMPS': 'Mụn do cạo râu',
        'LARGE PORES ON FACE': 'Lỗ chân lông to',
        'DRY SKIN': 'Da khô',
        'ROUGH TEXTURE ON FACE': 'Da sần sùi',
        'DULL SKIN': 'Da xỉn màu',
        'DARK SPOTS ON FACE': 'Thâm nám',
        'DARK CIRCLES ON FACE': 'Thâm quầng mắt',
        'FOREHEAD WRINKLES': 'Nếp nhăn trán',
        'UNDER-EYE WRINKLES': 'Nếp nhăn dưới mắt',
        'EYE BAGS': 'Bọng mắt',
        'OILY SKIN': 'Da dầu',
        'FACE REDNESS': 'Đỏ da mặt',
        'BALANCED': 'Cân bằng',
    }

    capture_id: Mapped[str] = mapped_column(
        ForeignKey('skin_captures.id', ondelete='CASCADE'), index=True
    )
    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    overall_score: Mapped[int] = mapped_column(Integer)
    hydration_score: Mapped[int] = mapped_column(Integer)
    brightness_score: Mapped[int] = mapped_column(Integer)
    texture_score: Mapped[int] = mapped_column(Integer)
    pores_score: Mapped[int] = mapped_column(Integer)
    acne_score: Mapped[int] = mapped_column(Integer)
    dark_spots_score: Mapped[int] = mapped_column(Integer)
    wrinkle_score: Mapped[int] = mapped_column(Integer)
    barrier_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    glow_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    smoothness_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    recovery_capacity: Mapped[int | None] = mapped_column(
        Integer, nullable=True
    )
    detected_zones: Mapped[list[dict]] = mapped_column(JSON, default=list)
    ai_summary: Mapped[str] = mapped_column(String(2000))
    ai_recommendations: Mapped[list[str]] = mapped_column(JSON, default=list)
    skin_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    skin_type_detected: Mapped[str | None] = mapped_column(
        String(32), nullable=True
    )
    analyzed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True
    )
    model_version: Mapped[str] = mapped_column(
        String(64), default='rule-engine-v1'
    )
    confidence_score: Mapped[float] = mapped_column(Float, default=0.75)
    heatmap_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    zone_breakdown: Mapped[dict] = mapped_column(JSON, default=dict)

    @classmethod
    def _issue_label_vi(cls, issue: str) -> str:
        normalized = (issue or '').strip().replace('_', ' ').replace('-', ' ')
        normalized = ' '.join(normalized.split())
        if not normalized:
            return issue
        return cls.DISEASE_LABELS_VI.get(normalized.upper(), normalized.title())

    @property
    def diseases(self) -> list[dict]:
        """Derived from detected_zones for frontend compatibility."""
        seen: dict[str, dict] = {}
        for zone in self.detected_zones or []:
            issue = zone.get('issue')
            if not issue or issue == 'balanced':
                continue
            score = zone.get('score', 100)
            pct = max(0, 100 - score)
            if issue not in seen or pct > seen[issue]['pct']:
                severity = (
                    'Nặng' if pct > 60 else 'Trung bình' if pct > 30 else 'Nhẹ'
                )
                seen[issue] = {
                    'name': self._issue_label_vi(issue),
                    'severity': severity,
                    'pct': round(pct),
                }
        return sorted(seen.values(), key=lambda item: -item['pct'])[:5]


class SkinMetricHistory(UUIDMixin, TimestampMixin, Base):
    __tablename__ = 'skin_metrics_history'

    user_id: Mapped[str] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    analysis_id: Mapped[str] = mapped_column(
        ForeignKey('skin_analyses.id', ondelete='CASCADE'), index=True
    )
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True
    )
    overall_score: Mapped[int] = mapped_column(Integer)
    hydration_score: Mapped[int] = mapped_column(Integer)
    brightness_score: Mapped[int] = mapped_column(Integer)
    texture_score: Mapped[int] = mapped_column(Integer)
    acne_score: Mapped[int] = mapped_column(Integer)
    dark_spots_score: Mapped[int] = mapped_column(Integer)
    pores_score: Mapped[int] = mapped_column(Integer, default=50)
    period_label: Mapped[str] = mapped_column(String(32), default='daily')
