from __future__ import annotations

import numpy as np
from fastapi import HTTPException, status

from ai_service.face_detection_adapter import detect_face


def validate_image_for_face_analysis(image_bgr: np.ndarray) -> None:
    face_detection = detect_face(image_bgr)
    if face_detection is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Không phát hiện khuôn mặt trong ảnh.',
        )
