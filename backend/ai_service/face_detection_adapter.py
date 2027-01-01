from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Benchmark decision: keep strict single-pass Haar; synthetic false-positive rate is 0/9.

_FACE_CASCADE_PATHS = [
    cv2.data.haarcascades + 'haarcascade_frontalface_default.xml',
    cv2.data.haarcascades + 'haarcascade_frontalface_alt.xml',
    cv2.data.haarcascades + 'haarcascade_frontalface_alt2.xml',
]
_EYE_CASCADE_PATH = cv2.data.haarcascades + 'haarcascade_eye.xml'

_FACE_CASCADES = [
    cascade
    for cascade in (
        cv2.CascadeClassifier(path)
        for path in _FACE_CASCADE_PATHS
        if Path(path).exists()
    )
    if not cascade.empty()
]
_EYE_CASCADE = (
    cv2.CascadeClassifier(_EYE_CASCADE_PATH)
    if Path(_EYE_CASCADE_PATH).exists()
    else None
)

if not _FACE_CASCADES:
    logger.warning(
        'No Haar cascade face classifiers loaded. Face detection will fail closed.'
    )
if _EYE_CASCADE is None or _EYE_CASCADE.empty():
    logger.warning(
        'No Haar cascade eye classifier loaded. Eye verification will fail closed.'
    )


@dataclass(frozen=True)
class FaceDetection:
    x: int
    y: int
    w: int
    h: int
    has_two_eyes: bool
    left_eye: tuple[int, int] | None
    right_eye: tuple[int, int] | None
    confidence: float

    @property
    def box(self) -> tuple[int, int, int, int]:
        return (self.x, self.y, self.w, self.h)


def _detect_two_haar_eyes(
    face_gray: np.ndarray,
) -> tuple[bool, tuple[int, int] | None, tuple[int, int] | None]:
    if _EYE_CASCADE is None or _EYE_CASCADE.empty():
        return False, None, None

    h, w = face_gray.shape
    upper_face = face_gray[: int(h * 0.62), :]
    eyes = _EYE_CASCADE.detectMultiScale(
        upper_face,
        scaleFactor=1.08,
        minNeighbors=5,
        minSize=(18, 18),
        flags=cv2.CASCADE_SCALE_IMAGE,
    )
    if len(eyes) < 2:
        return False, None, None

    eyes = sorted(eyes, key=lambda eye: eye[2] * eye[3], reverse=True)[:4]
    for i, left in enumerate(eyes):
        lx, ly, lw, lh = [int(v) for v in left]
        lc_x = lx + lw / 2
        lc_y = ly + lh / 2
        for right in eyes[i + 1 :]:
            rx, ry, rw, rh = [int(v) for v in right]
            rc_x = rx + rw / 2
            rc_y = ry + rh / 2
            horizontal_gap = abs(rc_x - lc_x)
            vertical_gap = abs(rc_y - lc_y)
            size_ratio = min(lw * lh, rw * rh) / max(lw * lh, rw * rh)
            if (
                horizontal_gap >= w * 0.22
                and vertical_gap <= h * 0.18
                and size_ratio >= 0.45
            ):
                left_center = (int(lc_x), int(lc_y))
                right_center = (int(rc_x), int(rc_y))
                return True, left_center, right_center
    return False, None, None


def detect_faces_haar(gray: np.ndarray) -> list[tuple[int, int, int, int]]:
    """Strict single-pass Haar face detection with no heuristic fallbacks."""
    if not _FACE_CASCADES:
        return []

    detected = _FACE_CASCADES[0].detectMultiScale(
        gray,
        scaleFactor=1.05,
        minNeighbors=4,
        minSize=(40, 40),
        flags=cv2.CASCADE_SCALE_IMAGE,
    )
    return (
        [tuple(map(int, face)) for face in detected]
        if len(detected) > 0
        else []
    )


def detect_face_haar(gray: np.ndarray) -> FaceDetection | None:
    faces = detect_faces_haar(gray)
    if not faces:
        return None

    x, y, w, h = max(faces, key=lambda face: face[2] * face[3])
    has_two_eyes, left_eye, right_eye = _detect_two_haar_eyes(
        gray[y : y + h, x : x + w]
    )
    return FaceDetection(
        x=x,
        y=y,
        w=w,
        h=h,
        has_two_eyes=has_two_eyes,
        left_eye=left_eye,
        right_eye=right_eye,
        confidence=0.0,
    )


def detect_face(bgr: np.ndarray) -> FaceDetection | None:
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    return detect_face_haar(gray)


def has_two_haar_eyes(face_gray: np.ndarray) -> bool:
    has_two_eyes, _, _ = _detect_two_haar_eyes(face_gray)
    return has_two_eyes
