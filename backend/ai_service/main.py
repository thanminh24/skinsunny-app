from __future__ import annotations

import base64
import logging
import os
import tempfile
import threading
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException, status

from ai_service.acne_segmentation import run_segmentation
from ai_service.face_analysis_validation import validate_image_for_face_analysis
from ai_service.face_problem_classifier import run_classification
from ai_service.model_loader import (
    get_acne_severity_pipeline,
    get_face_learner,
    get_segmentation_model,
)
from ai_service.schemas import AnalyzeRequest, AnalyzeResponse

logger = logging.getLogger(__name__)

app = FastAPI(title='SkinSunny AI Inference Service', version='0.1.0')

SEGMENTATION_MODEL_PATH = os.getenv('FACE_SEGMENTATION_MODEL_PATH', '')
CLASSIFIER_MODEL_PATH = os.getenv('FACE_CLASSIFIER_MODEL_PATH', '')
ACNE_CLASSIFIER_MODEL_ID = os.getenv(
    'ACNE_CLASSIFIER_MODEL_ID', 'imfarzanansari/skintelligent-acne'
)
FACE_AI_CACHE_DIR = os.getenv('FACE_AI_CACHE_DIR', './var/model-cache')
MASK_THRESHOLD = float(os.getenv('FACE_AI_MASK_THRESHOLD', '0.2'))
MASK_OPACITY = float(os.getenv('FACE_AI_MASK_OPACITY', '0.85'))
MIN_COMPONENT_AREA = int(os.getenv('FACE_AI_MIN_COMPONENT_AREA', '40'))

_SEG_MODEL_AVAILABLE = (
    bool(SEGMENTATION_MODEL_PATH) and Path(SEGMENTATION_MODEL_PATH).exists()
)
_CLF_MODEL_AVAILABLE = (
    bool(CLASSIFIER_MODEL_PATH) and Path(CLASSIFIER_MODEL_PATH).exists()
)
logger.info(
    'AI service starting — segmentation=%s (%s) | classifier=%s (%s) | hf_model=%s',
    'available' if _SEG_MODEL_AVAILABLE else 'MISSING',
    SEGMENTATION_MODEL_PATH or 'not configured',
    'available' if _CLF_MODEL_AVAILABLE else 'MISSING',
    CLASSIFIER_MODEL_PATH or 'not configured',
    ACNE_CLASSIFIER_MODEL_ID,
)


def _prewarm_models() -> None:
    """Load all models into RAM in the background so the first request is instant."""
    try:
        if SEGMENTATION_MODEL_PATH:
            get_segmentation_model(SEGMENTATION_MODEL_PATH)
            logger.info('Segmentation model ready')
    except Exception as exc:
        logger.warning('Segmentation model prewarm failed: %s', exc)
    try:
        if CLASSIFIER_MODEL_PATH:
            get_face_learner(CLASSIFIER_MODEL_PATH)
            logger.info('Face classifier model ready')
    except Exception as exc:
        logger.warning('Face classifier prewarm failed: %s', exc)
    try:
        get_acne_severity_pipeline(ACNE_CLASSIFIER_MODEL_ID, FACE_AI_CACHE_DIR)
        logger.info('HF acne severity model ready')
    except Exception as exc:
        logger.warning('HF acne severity prewarm failed: %s', exc)


@app.on_event('startup')
def startup_prewarm() -> None:
    threading.Thread(
        target=_prewarm_models, daemon=True, name='model-prewarm'
    ).start()


@app.get('/health')
def health() -> dict[str, str]:
    return {'status': 'ok', 'service': 'ai-inference'}


@app.get('/health/detail')
def health_detail() -> dict:
    """Return which models are configured and available on disk."""
    return {
        'status': 'ok',
        'models': {
            'segmentation': {
                'path': SEGMENTATION_MODEL_PATH,
                'available': _SEG_MODEL_AVAILABLE,
            },
            'face_classifier': {
                'path': CLASSIFIER_MODEL_PATH,
                'available': _CLF_MODEL_AVAILABLE,
            },
            'acne_severity_hf': {
                'model_id': ACNE_CLASSIFIER_MODEL_ID,
                'available': True,  # always attempted (downloads on first use)
            },
        },
    }


def _validate_image_for_face_analysis(image_bgr: np.ndarray) -> None:
    validate_image_for_face_analysis(image_bgr)


@app.post('/ai/analyze', response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    notes: list[str] = []

    # Decode base64 image to temp file
    try:
        image_bytes = base64.b64decode(payload.image_b64)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Invalid base64 image payload',
        )
    # Reject oversized decoded payloads before any model work
    max_decoded_mb = int(os.getenv('AI_MAX_DECODED_MB', '16'))
    if len(image_bytes) > max_decoded_mb * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f'Decoded image exceeds {max_decoded_mb}MB limit',
        )
    suffix = f'.{payload.image_format}'
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(image_bytes)
        tmp_path = tmp.name

    try:
        image_bgr = cv2.imread(tmp_path, cv2.IMREAD_COLOR)
        if image_bgr is None:
            raise ValueError('Unable to decode image from base64 payload')
        _validate_image_for_face_analysis(image_bgr)
        image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)

        # ── Segmentation ─────────────────────────────────────────────────────
        acne_regions: list[dict] = []
        acne_area_ratio = 0.0
        overlay_b64: str | None = None

        if payload.run_segmentation:
            if _SEG_MODEL_AVAILABLE:
                try:
                    seg_result = run_segmentation(
                        image_rgb,
                        SEGMENTATION_MODEL_PATH,
                        mask_threshold=MASK_THRESHOLD,
                        mask_opacity=MASK_OPACITY,
                        min_component_area=MIN_COMPONENT_AREA,
                    )
                    acne_regions = seg_result['acne_regions']
                    acne_area_ratio = seg_result['acne_area_ratio']
                    overlay_b64 = seg_result['overlay_b64']
                    notes.append(
                        f'Segmentation: {len(acne_regions)} acne region(s) detected'
                    )
                except Exception as exc:
                    logger.error(
                        'Segmentation failed for capture=%s: %s',
                        payload.capture_id,
                        exc,
                    )
                    notes.append(f'Segmentation error: {exc}')
            else:
                notes.append(
                    f'Segmentation skipped — model file not found: {SEGMENTATION_MODEL_PATH}. '
                    'Place acnes_model.pth in backend/models/ to enable.'
                )
        else:
            notes.append('Segmentation disabled by request flag')

        # ── Face Problem Classification ───────────────────────────────────────
        face_problems: dict[str, float] = {}
        top_problem = 'Unknown'
        top_confidence = 0.0

        if payload.run_classification:
            if _CLF_MODEL_AVAILABLE:
                try:
                    clf_result = run_classification(
                        tmp_path, CLASSIFIER_MODEL_PATH
                    )
                    face_problems = clf_result['face_problems']
                    top_problem = clf_result['top_problem']
                    top_confidence = clf_result['top_confidence']
                    notes.append(
                        f'Classifier: top={top_problem} ({top_confidence:.2f})'
                    )
                except Exception as exc:
                    logger.error(
                        'Classification failed for capture=%s: %s',
                        payload.capture_id,
                        exc,
                    )
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail='Face classifier failed.',
                    ) from exc
            else:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail='Face classifier model file not found. Analysis score was not created.',
                )
        else:
            notes.append('Classification disabled by request flag')

        # ── Acne Severity (HuggingFace) ───────────────────────────────────────
        severity_label = 'Unavailable'
        severity_confidence = 0.0
        try:
            pipeline = get_acne_severity_pipeline(
                ACNE_CLASSIFIER_MODEL_ID, FACE_AI_CACHE_DIR
            )
            result = pipeline(tmp_path)
            if isinstance(result, list) and result:
                if isinstance(result[0], list):
                    result = result[0]
                best = max(
                    result, key=lambda item: float(item.get('score', 0.0))
                )
                severity_label = _map_severity_label(
                    str(best.get('label', 'Unknown'))
                )
                severity_confidence = float(best.get('score', 0.0))
            notes.append(
                f'HF severity: {severity_label} ({severity_confidence:.2f})'
            )
        except Exception as exc:
            logger.error(
                'Severity classification failed for capture=%s: %s',
                payload.capture_id,
                exc,
            )
            notes.append(f'HF severity error: {exc}')

        logger.info(
            'analyze done capture=%s | seg_regions=%d | clf_top=%s | severity=%s',
            payload.capture_id,
            len(acne_regions),
            top_problem,
            severity_label,
        )

        return AnalyzeResponse(
            acne_regions=acne_regions,
            acne_area_ratio=acne_area_ratio,
            overlay_image_b64=overlay_b64,
            face_problems=face_problems,
            top_problem=top_problem,
            top_confidence=top_confidence,
            acne_severity_label=severity_label,
            acne_severity_confidence=severity_confidence,
            notes=notes,
        )

    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


def _map_severity_label(label: str) -> str:
    """Map HF model severity label to human-readable Vietnamese text."""
    levels = {
        'level -1': 'Da sạch mụn',
        'level 0': 'Thỉnh thoảng có mụn',
        'level 1': 'Mụn nhẹ',
        'level 2': 'Mụn vừa',
        'level 3': 'Mụn nặng',
        'level 4': 'Mụn rất nặng',
    }
    normalized = label.strip().lower()

    if normalized in levels:
        return levels[normalized]

    for key, value in levels.items():
        if normalized.startswith(key) or key in normalized:
            return value

    import re

    match = re.search(r'level\s*(-?\d+)', normalized)
    if match:
        key = f'level {match.group(1)}'
        if key in levels:
            return levels[key]

    if 'clear' in normalized or '-1' in normalized:
        return 'Da sạch mụn'
    if 'mild' in normalized or '0' in normalized:
        return 'Thỉnh thoảng có mụn'
    if 'moderate' in normalized or '1' in normalized:
        return 'Mụn nhẹ'
    if 'severe' in normalized or '2' in normalized:
        return 'Mụn vừa'
    if 'very' in normalized or '3' in normalized:
        return 'Mụn nặng'
    if 'extreme' in normalized or '4' in normalized:
        return 'Mụn rất nặng'

    return label
