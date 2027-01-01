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


def _decode_image(payload: AnalyzeRequest) -> bytes:
    """Returns the image bytes; refuses bad or oversized payloads."""
    try:
        image_bytes = base64.b64decode(payload.image_b64)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Invalid base64 image payload',
        )
    max_decoded_mb = int(os.getenv('AI_MAX_DECODED_MB', '16'))
    if len(image_bytes) > max_decoded_mb * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f'Decoded image exceeds {max_decoded_mb}MB limit',
        )
    return image_bytes


def _load_face_image(path: str) -> np.ndarray:
    """Reads the image as RGB after checking that it shows a face."""
    image_bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    if image_bgr is None:
        raise ValueError('Unable to decode image from base64 payload')
    _validate_image_for_face_analysis(image_bgr)
    return cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)


def _segment_acne(
    payload: AnalyzeRequest, image_rgb: np.ndarray, notes: list[str]
) -> dict:
    """Finds acne regions; a failure is noted and gives an empty result."""
    empty = {'acne_regions': [], 'acne_area_ratio': 0.0, 'overlay_b64': None}
    if not payload.run_segmentation:
        notes.append('Segmentation disabled by request flag')
        return empty
    if not _SEG_MODEL_AVAILABLE:
        notes.append(
            'Segmentation skipped — model file not found: '
            f'{SEGMENTATION_MODEL_PATH}. '
            'Place acnes_model.pth in backend/models/ to enable.'
        )
        return empty
    try:
        result = run_segmentation(
            image_rgb,
            SEGMENTATION_MODEL_PATH,
            mask_threshold=MASK_THRESHOLD,
            mask_opacity=MASK_OPACITY,
            min_component_area=MIN_COMPONENT_AREA,
        )
    except Exception as exc:
        logger.error(
            'Segmentation failed for capture=%s: %s', payload.capture_id, exc
        )
        notes.append(f'Segmentation error: {exc}')
        return empty
    count = len(result['acne_regions'])
    notes.append(f'Segmentation: {count} acne region(s) detected')
    return result


def _classify_face(
    payload: AnalyzeRequest, path: str, notes: list[str]
) -> dict:
    """Names the face problems; without them there is no score (503)."""
    if not payload.run_classification:
        notes.append('Classification disabled by request flag')
        return {
            'face_problems': {},
            'top_problem': 'Unknown',
            'top_confidence': 0.0,
        }
    if not _CLF_MODEL_AVAILABLE:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail='Face classifier model file not found. '
            'Analysis score was not created.',
        )
    try:
        result = run_classification(path, CLASSIFIER_MODEL_PATH)
    except Exception as exc:
        logger.error(
            'Classification failed for capture=%s: %s', payload.capture_id, exc
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail='Face classifier failed.',
        ) from exc
    top, confidence = result['top_problem'], result['top_confidence']
    notes.append(f'Classifier: top={top} ({confidence:.2f})')
    return result


def _best_severity(result: list) -> tuple[str, float]:
    """Picks the most likely acne severity out of the model's answer."""
    if not isinstance(result, list) or not result:
        return 'Unavailable', 0.0
    if isinstance(result[0], list):
        result = result[0]
    best = max(result, key=lambda item: float(item.get('score', 0.0)))
    label = _map_severity_label(str(best.get('label', 'Unknown')))
    return label, float(best.get('score', 0.0))


def _rate_severity(
    payload: AnalyzeRequest, path: str, notes: list[str]
) -> tuple[str, float]:
    """Rates acne severity; a failure is noted, not raised."""
    try:
        pipeline = get_acne_severity_pipeline(
            ACNE_CLASSIFIER_MODEL_ID, FACE_AI_CACHE_DIR
        )
        label, confidence = _best_severity(pipeline(path))
    except Exception as exc:
        logger.error(
            'Severity classification failed for capture=%s: %s',
            payload.capture_id,
            exc,
        )
        notes.append(f'HF severity error: {exc}')
        return 'Unavailable', 0.0
    notes.append(f'HF severity: {label} ({confidence:.2f})')
    return label, confidence


def _run_models(payload: AnalyzeRequest, path: str) -> AnalyzeResponse:
    """Runs the three models on one stored photo."""
    notes: list[str] = []
    image_rgb = _load_face_image(path)
    acne = _segment_acne(payload, image_rgb, notes)
    face = _classify_face(payload, path, notes)
    severity, severity_confidence = _rate_severity(payload, path, notes)
    logger.info(
        'analyze done capture=%s | seg_regions=%d | clf_top=%s | severity=%s',
        payload.capture_id,
        len(acne['acne_regions']),
        face['top_problem'],
        severity,
    )
    return AnalyzeResponse(
        acne_regions=acne['acne_regions'],
        acne_area_ratio=acne['acne_area_ratio'],
        overlay_image_b64=acne['overlay_b64'],
        face_problems=face['face_problems'],
        top_problem=face['top_problem'],
        top_confidence=face['top_confidence'],
        acne_severity_label=severity,
        acne_severity_confidence=severity_confidence,
        notes=notes,
    )


@app.post('/ai/analyze', response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Analyses one photo; the temporary file is always removed."""
    image_bytes = _decode_image(payload)
    suffix = f'.{payload.image_format}'
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(image_bytes)
    try:
        return _run_models(payload, tmp.name)
    finally:
        try:
            os.unlink(tmp.name)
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
