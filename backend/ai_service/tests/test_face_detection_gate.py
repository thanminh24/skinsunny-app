from __future__ import annotations

import json
import time
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi import HTTPException

from ai_service.face_analysis_validation import validate_image_for_face_analysis
from ai_service.face_detection_adapter import FaceDetection, detect_face_haar

from .image_fixtures import (
    BENCHMARK_IMAGES,
    animal_proxy,
    checkerboard,
    gradient,
    landscape_pattern,
    radial_gradient,
    random_noise,
    solid,
)

BENCHMARK_PATH = Path(__file__).with_name('benchmark_results.json')


def _assert_rejected_for_face(image: np.ndarray) -> None:
    with pytest.raises(HTTPException) as exc_info:
        validate_image_for_face_analysis(image)
    assert exc_info.value.status_code == 400
    assert 'khuôn mặt' in str(exc_info.value.detail)


@pytest.mark.parametrize(
    'image',
    [
        solid(),
        gradient(),
        checkerboard(),
        random_noise(),
        landscape_pattern(),
        radial_gradient(),
        animal_proxy(),
    ],
)
def test_non_facial_images_rejected(image: np.ndarray) -> None:
    """Non-facial synthetic images stop at the face detection gate."""
    _assert_rejected_for_face(image)


def test_too_dark_with_face_not_rejected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Brightness is not a blocking gate when Haar finds a face."""
    monkeypatch.setattr(
        'ai_service.face_analysis_validation.detect_face',
        lambda image: FaceDetection(
            200, 110, 240, 240, True, (70, 70), (160, 70), 0.9
        ),
    )
    validate_image_for_face_analysis(solid(val=20))


def test_too_bright_with_face_not_rejected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Overexposure is not a blocking gate when Haar finds a face."""
    monkeypatch.setattr(
        'ai_service.face_analysis_validation.detect_face',
        lambda image: FaceDetection(
            200, 110, 240, 240, True, (70, 70), (160, 70), 0.9
        ),
    )
    validate_image_for_face_analysis(solid(val=245))


def test_face_too_small_not_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    """Face size is not a blocking gate once Haar finds a face."""
    monkeypatch.setattr(
        'ai_service.face_analysis_validation.detect_face',
        lambda image: FaceDetection(
            300, 220, 70, 70, True, (20, 20), (48, 20), 0.9
        ),
    )
    validate_image_for_face_analysis(solid())


def test_face_off_center_not_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    """Face centering is not a blocking gate once Haar finds a face."""
    monkeypatch.setattr(
        'ai_service.face_analysis_validation.detect_face',
        lambda image: FaceDetection(
            0, 0, 16, 800, True, (4, 200), (12, 200), 0.9
        ),
    )
    validate_image_for_face_analysis(solid())


def test_no_two_eyes_not_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    """Eye detection is not a blocking gate once Haar finds a face."""
    monkeypatch.setattr(
        'ai_service.face_analysis_validation.detect_face',
        lambda image: FaceDetection(200, 110, 240, 240, False, None, None, 0.9),
    )
    validate_image_for_face_analysis(solid())


def test_low_skin_ratio_not_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    """Skin-color ratio is not a blocking gate once Haar finds a face."""
    image = solid()
    image[110:350, 200:440] = (190, 60, 30)
    monkeypatch.setattr(
        'ai_service.face_analysis_validation.detect_face',
        lambda image: FaceDetection(
            200, 110, 240, 240, True, (70, 70), (160, 70), 0.9
        ),
    )
    validate_image_for_face_analysis(image)


@pytest.mark.parametrize(
    'image_type,image_factory', list(BENCHMARK_IMAGES.items())[:5]
)
def test_benchmark_record_haar(image_type: str, image_factory) -> None:
    """Benchmark records Haar detection timing for later backend comparison."""
    image = image_factory()
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    started = time.perf_counter()
    detected = detect_face_haar(gray) is not None
    elapsed_ms = (time.perf_counter() - started) * 1000
    records = []
    if BENCHMARK_PATH.exists():
        records = json.loads(BENCHMARK_PATH.read_text())
    records = [
        row
        for row in records
        if not (row['backend'] == 'haar' and row['image_type'] == image_type)
    ]
    records.append(
        {
            'backend': 'haar',
            'image_type': image_type,
            'detected': detected,
            'elapsed_ms': elapsed_ms,
            'confidence': 0.0,
        }
    )
    BENCHMARK_PATH.write_text(
        json.dumps(records, indent=2, ensure_ascii=False) + '\n'
    )


def test_face_check_is_only_quality_gate() -> None:
    """No-face image returns the only face validation error."""
    with pytest.raises(HTTPException) as exc_info:
        validate_image_for_face_analysis(gradient())
    assert 'khuôn mặt' in str(exc_info.value.detail)
