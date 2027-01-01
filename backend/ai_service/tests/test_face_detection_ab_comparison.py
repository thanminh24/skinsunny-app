from __future__ import annotations

import json
import time
from collections import defaultdict
from pathlib import Path

import cv2
import pytest

from ai_service.face_detection_adapter import FaceDetection, detect_face_haar

from .image_fixtures import BENCHMARK_IMAGES

BENCHMARK_PATH = Path(__file__).with_name('benchmark_results.json')
SUMMARY_PATH = Path(__file__).with_name('benchmark_summary.txt')


@pytest.fixture(scope='session')
def benchmark_records() -> list[dict]:
    return []


@pytest.fixture(scope='session', autouse=True)
def write_benchmark_summary(benchmark_records: list[dict]):
    yield
    if not benchmark_records:
        return

    by_image: dict[str, dict[str, bool]] = defaultdict(dict)
    for row in benchmark_records:
        by_image[row['image_type']][row['backend']] = row['detected']

    lines = ['image_type          haar_detected   mediapipe_detected']
    backend_counts = defaultdict(int)
    backend_false_positives = defaultdict(int)
    for image_type in sorted(by_image):
        haar_detected = by_image[image_type].get('haar')
        mediapipe_detected = by_image[image_type].get('mediapipe')
        for backend, detected in by_image[image_type].items():
            backend_counts[backend] += 1
            if detected:
                backend_false_positives[backend] += 1
        lines.append(
            f'{image_type:<19} {str(haar_detected):<15} {str(mediapipe_detected):<18}'
        )

    lines.append('')
    lines.append(
        f'Haar false-positive rate: {backend_false_positives["haar"]} / {backend_counts["haar"]}'
    )
    if backend_counts['mediapipe']:
        lines.append(
            f'MediaPipe false-positive rate: {backend_false_positives["mediapipe"]} / {backend_counts["mediapipe"]}'
        )
    else:
        lines.append(
            'MediaPipe false-positive rate: not run (optional dependency not installed)'
        )
    SUMMARY_PATH.write_text('\n'.join(lines) + '\n')
    BENCHMARK_PATH.write_text(
        json.dumps(benchmark_records, indent=2, ensure_ascii=False) + '\n'
    )


def _detect_face_mediapipe_for_benchmark(image) -> FaceDetection | None:
    mediapipe = pytest.importorskip('mediapipe')
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    image_h, image_w = image.shape[:2]
    with mediapipe.solutions.face_detection.FaceDetection(
        model_selection=0,
        min_detection_confidence=0.7,
    ) as detector:
        result = detector.process(rgb)

    if not result.detections:
        return None

    detection = max(
        result.detections, key=lambda item: item.score[0] if item.score else 0.0
    )
    relative_box = detection.location_data.relative_bounding_box
    x = max(0, int(relative_box.xmin * image_w))
    y = max(0, int(relative_box.ymin * image_h))
    w = min(image_w - x, int(relative_box.width * image_w))
    h = min(image_h - y, int(relative_box.height * image_h))
    return FaceDetection(
        x,
        y,
        w,
        h,
        True,
        None,
        None,
        float(detection.score[0]) if detection.score else 0.0,
    )


@pytest.mark.parametrize('backend', ['haar', 'mediapipe'])
@pytest.mark.parametrize(
    'image_type,image_factory', list(BENCHMARK_IMAGES.items())
)
def test_face_detection_ab_comparison(
    backend: str, image_type: str, image_factory, benchmark_records: list[dict]
) -> None:
    image = image_factory()
    started = time.perf_counter()
    if backend == 'mediapipe':
        detection = _detect_face_mediapipe_for_benchmark(image)
    else:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        detection = detect_face_haar(gray)

    elapsed_ms = (time.perf_counter() - started) * 1000
    benchmark_records.append(
        {
            'backend': backend,
            'image_type': image_type,
            'detected': detection is not None,
            'elapsed_ms': elapsed_ms,
            'confidence': detection.confidence
            if detection is not None
            else 0.0,
        }
    )


def test_haar_false_positive_rate_is_zero_on_synthetic_corpus() -> None:
    false_positives = 0
    for image_factory in BENCHMARK_IMAGES.values():
        image = image_factory()
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        if detect_face_haar(gray) is not None:
            false_positives += 1
    assert false_positives == 0
