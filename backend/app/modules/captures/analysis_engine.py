"""Face analysis orchestrator — calls AI service, delegates to sub-modules."""

from __future__ import annotations

import base64
import logging
import time
from dataclasses import dataclass
from pathlib import Path
from statistics import mean
from typing import Any
from uuid import uuid4

import httpx
from fastapi import HTTPException, status

from app.core.config import settings
from app.core.storage import resolve_local_path
from app.modules.captures.models import SkinCapture
from app.modules.captures.score_mapper import SCORE_MAPPING, probs_to_score
from app.modules.captures.summary_builder import (
    build_recommendations,
    build_summary,
    estimate_skin_age,
)
from app.modules.captures.zone_analyzer import (
    build_zone_breakdown_from_probs,
    build_zone_breakdown_map,
)
from app.modules.users.models import User

logger = logging.getLogger(__name__)


@dataclass
class FaceAnalysisArtifacts:
    model_version: str
    confidence_score: float
    acne_score: int
    wrinkle_score: int
    pores_score: int
    brightness_score: int
    hydration_score: int
    texture_score: int
    dark_spots_score: int
    detected_zones: list[dict[str, Any]]
    heatmap_url: str | None
    notes: list[str]
    acne_severity: str | None = None
    acne_severity_confidence: float = 0.0
    face_condition_top1: dict[str, float] | None = None
    acne_regions: list[dict[str, float]] | None = None


class LocalFaceAnalyzer:
    """Adapter that calls the AI Inference Service for real model-backed analysis."""

    def __init__(self) -> None:
        self.model_version = settings.face_ai_model_version
        self.upload_dir = Path(settings.upload_dir)

    def analyze(
        self, capture: SkinCapture, user: User
    ) -> FaceAnalysisArtifacts:
        image_path = resolve_local_path(capture.image_url)

        if not settings.ai_service_enabled:
            logger.warning(
                'capture=%s AI_SERVICE_ENABLED=false — analysis rejected',
                capture.id,
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail='AI service is disabled. Enable AI_SERVICE_ENABLED to analyze skin captures.',
            )

        if not image_path:
            logger.warning(
                'capture=%s image_path unresolvable — analysis rejected',
                capture.id,
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail='Image file could not be resolved.',
            )

        try:
            return self._call_ai_service(capture, user, image_path)
        except HTTPException:
            raise
        except Exception as exc:
            logger.error(
                'capture=%s AI service failed; fallback disabled: %s',
                capture.id,
                exc,
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail='AI service failed. Please try again when the model service is available.',
            ) from exc

    def _call_ai_service(
        self, capture: SkinCapture, user: User, image_path: str
    ) -> FaceAnalysisArtifacts:
        logger.info(f'Calling AI service for capture={capture.id}')
        start = time.monotonic()

        with open(image_path, 'rb') as f:
            image_b64 = base64.b64encode(f.read()).decode('utf-8')

        ext = Path(image_path).suffix.lstrip('.').lower()
        if ext not in ('jpeg', 'jpg', 'png', 'webp'):
            ext = 'jpeg'
        if ext == 'jpg':
            ext = 'jpeg'

        payload = {
            'image_b64': image_b64,
            'image_format': ext,
            'capture_id': capture.id,
            'user_id': user.id,
            'run_segmentation': True,
            'run_classification': True,
        }

        try:
            with httpx.Client(timeout=settings.ai_service_timeout) as client:
                resp = client.post(
                    f'{settings.ai_service_url}/ai/analyze', json=payload
                )
                if resp.status_code >= 400:
                    detail = 'AI service rejected the image.'
                    try:
                        body = resp.json()
                        detail = str(
                            body.get('detail') or body.get('message') or detail
                        )
                    except ValueError:
                        detail = resp.text or detail
                    raise HTTPException(
                        status_code=resp.status_code, detail=detail
                    )
                data = resp.json()
        except HTTPException:
            raise
        except Exception as exc:
            elapsed = time.monotonic() - start
            logger.error(f'AI service failed after {elapsed:.2f}s: {exc}')
            raise

        elapsed = time.monotonic() - start
        ai_notes = data.get('notes', [])
        logger.info(
            'capture=%s AI responded in %.2fs | top=%s | regions=%d | severity=%s | notes=%s',
            capture.id,
            elapsed,
            data.get('top_problem', 'Unknown'),
            len(data.get('acne_regions', [])),
            data.get('acne_severity_label', '?'),
            ai_notes,
        )

        probs = data.get('face_problems', {})
        if not probs:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail='Face classifier model did not return probabilities. Analysis score was not created.',
            )
        acne_regions = data.get('acne_regions', [])
        acne_area_ratio = data.get('acne_area_ratio', 0.0)
        overlay_b64 = data.get('overlay_image_b64')

        scores = {
            field: probs_to_score(field, probs) for field in SCORE_MAPPING
        }

        seg_penalty = min(15, len(acne_regions)) + min(
            25, acne_area_ratio * 250
        )
        scores['acne_score'] = int(
            max(15, min(98, scores['acne_score'] - seg_penalty))
        )

        detected_zones = build_zone_breakdown_from_probs(probs, scores)

        heatmap_url = None
        if overlay_b64:
            heatmap_url = self._save_overlay_b64(overlay_b64, capture)

        return FaceAnalysisArtifacts(
            model_version=self.model_version,
            confidence_score=round(data.get('top_confidence', 0.75), 2),
            acne_score=scores['acne_score'],
            wrinkle_score=scores['wrinkle_score'],
            pores_score=scores['pores_score'],
            brightness_score=scores['brightness_score'],
            hydration_score=scores['hydration_score'],
            texture_score=scores['texture_score'],
            dark_spots_score=scores['dark_spots_score'],
            detected_zones=detected_zones,
            heatmap_url=heatmap_url,
            notes=data.get('notes', ['AI service analysis completed']),
            acne_severity=data.get('acne_severity_label'),
            acne_severity_confidence=data.get('acne_severity_confidence', 0.0),
            face_condition_top1={
                data.get('top_problem', 'Unknown'): data.get(
                    'top_confidence', 0.0
                )
            }
            if data.get('top_problem')
            else {},
            acne_regions=acne_regions,
        )

    def _save_overlay_b64(self, overlay_b64: str, capture: SkinCapture) -> str:
        import cv2
        import numpy as np

        target_dir = self.upload_dir / 'analysis' / capture.user_id
        target_dir.mkdir(parents=True, exist_ok=True)
        target = target_dir / f'{capture.id or uuid4().hex}-overlay.png'

        img_bytes = base64.b64decode(overlay_b64)
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        cv2.imwrite(str(target), img)

        rel = target.relative_to(self.upload_dir).as_posix()
        return f'{settings.public_base_url.rstrip("/")}/media/{rel}'


def build_analysis_payload(capture: SkinCapture, user: User) -> dict[str, Any]:
    artifacts = LocalFaceAnalyzer().analyze(capture, user)
    overall = int(
        mean(
            [
                artifacts.hydration_score,
                artifacts.brightness_score,
                artifacts.texture_score,
                artifacts.pores_score,
                artifacts.acne_score,
                artifacts.dark_spots_score,
                artifacts.wrinkle_score,
            ]
        )
    )

    # Composite MACS indices: M=acne, A=hydration, C=texture, S=brightness
    M = artifacts.acne_score
    A = artifacts.hydration_score
    C = artifacts.texture_score
    S = artifacts.brightness_score
    barrier_index = round(0.4 * A + 0.3 * M + 0.3 * C)
    glow_index = round(0.5 * S + 0.3 * A + 0.2 * C)
    smoothness_index = round(0.6 * C + 0.2 * M + 0.2 * A)
    recovery_capacity = round(0.5 * A + 0.3 * C + 0.2 * M)

    return {
        'overall_score': overall,
        'hydration_score': artifacts.hydration_score,
        'brightness_score': artifacts.brightness_score,
        'texture_score': artifacts.texture_score,
        'pores_score': artifacts.pores_score,
        'acne_score': artifacts.acne_score,
        'dark_spots_score': artifacts.dark_spots_score,
        'wrinkle_score': artifacts.wrinkle_score,
        'barrier_index': barrier_index,
        'glow_index': glow_index,
        'smoothness_index': smoothness_index,
        'recovery_capacity': recovery_capacity,
        'detected_zones': artifacts.detected_zones,
        'ai_summary': build_summary(artifacts, user),
        'ai_recommendations': build_recommendations(artifacts, user),
        'skin_age': estimate_skin_age(overall),
        'skin_type_detected': user.skin_type,
        'model_version': artifacts.model_version,
        'confidence_score': artifacts.confidence_score,
        'heatmap_url': artifacts.heatmap_url,
        'zone_breakdown': build_zone_breakdown_map(
            artifacts.detected_zones,
            artifacts.acne_severity,
            artifacts.acne_severity_confidence,
            artifacts.face_condition_top1,
            len(artifacts.acne_regions or []),
            artifacts.acne_regions or [],
        ),
    }
