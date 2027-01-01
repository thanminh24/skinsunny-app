from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

logger = logging.getLogger(__name__)

_CASCADE_PATHS = [
    cv2.data.haarcascades + 'haarcascade_frontalface_default.xml',
    cv2.data.haarcascades + 'haarcascade_frontalface_alt.xml',
    cv2.data.haarcascades + 'haarcascade_frontalface_alt2.xml',
]

_CASCADES = [
    c
    for c in (
        cv2.CascadeClassifier(p) for p in _CASCADE_PATHS if Path(p).exists()
    )
    if not c.empty()
]

if not _CASCADES:
    logger.warning(
        'No Haar cascade face classifiers loaded. Face detection will be skipped.'
    )

# In-memory cache keyed by SHA-256 of file content (first 128 KB is enough for identity)
_RESULT_CACHE: dict[str, 'QualityResult'] = {}
_CACHE_MAX = 512


@dataclass
class QualityResult:
    focus_score: float
    lighting_score: float
    angle_score: float
    face_found: bool
    face_size_ratio: float
    rejected: bool
    rejection_reason: str | None


def _file_hash(path: str) -> str:
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        h.update(f.read(131072))  # first 128 KB
    return h.hexdigest()


def _detect_faces(gray: np.ndarray) -> list:
    if not _CASCADES:
        return []
    detected = _CASCADES[0].detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(60, 60),
        flags=cv2.CASCADE_SCALE_IMAGE,
    )
    return list(detected) if len(detected) > 0 else []


def check_image_quality(image_path: str) -> QualityResult:
    # Return cached result for identical image bytes
    try:
        key = _file_hash(image_path)
        if key in _RESULT_CACHE:
            logger.debug('Quality check cache hit: %s', image_path)
            return _RESULT_CACHE[key]
    except OSError:
        key = None

    img = cv2.imread(image_path)
    if img is None:
        logger.warning('Cannot read image: %s', image_path)
        return QualityResult(
            0, 0, 0, False, 0.0, True, 'Không đọc được file ảnh.'
        )

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    logger.debug('Image size: %dx%d', w, h)

    # Blur detection via Laplacian variance
    lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()
    focus_score = float(min(100, max(0, (lap_var / 300) * 100)))
    logger.debug(
        'Laplacian variance: %.2f -> focus_score: %.1f', lap_var, focus_score
    )

    # Lighting scores (recorded but not used for rejection)
    mean_brightness = float(gray.mean())
    if mean_brightness < 40:
        lighting_score = float(mean_brightness / 40 * 40)
    elif mean_brightness > 240:
        lighting_score = float(max(0, 100 - (mean_brightness - 240) * 1.5))
    else:
        lighting_score = float(40 + (mean_brightness - 40) / 160 * 60)
    logger.debug(
        'Mean brightness: %.1f -> lighting_score: %.1f',
        mean_brightness,
        lighting_score,
    )

    # Face detection
    faces = _detect_faces(gray)
    face_found = len(faces) > 0
    face_size_ratio = 0.0
    angle_score = 30.0

    if face_found:
        fx, fy, fw, fh = max(faces, key=lambda f: f[2] * f[3])
        face_size_ratio = (fw * fh) / (w * h)
        angle_score = 90.0
        logger.debug('Face found: size_ratio=%.4f', face_size_ratio)
    else:
        logger.warning('No face detected in %s', image_path)

    # Keep quality scores for UI feedback, but only block when no face is detected.
    rejection_reason = None
    if not face_found:
        rejection_reason = 'Không phát hiện khuôn mặt. Vui lòng chụp lại với toàn bộ khuôn mặt ở giữa khung hình.'

    result = QualityResult(
        focus_score=round(focus_score, 1),
        lighting_score=round(lighting_score, 1),
        angle_score=round(angle_score, 1),
        face_found=face_found,
        face_size_ratio=round(face_size_ratio, 4),
        rejected=rejection_reason is not None,
        rejection_reason=rejection_reason,
    )
    logger.info('Quality check: %s', result)

    if key is not None:
        if len(_RESULT_CACHE) >= _CACHE_MAX:
            _RESULT_CACHE.pop(next(iter(_RESULT_CACHE)))
        _RESULT_CACHE[key] = result

    return result
