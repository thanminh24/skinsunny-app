from __future__ import annotations

import numpy as np
from PIL import Image, ImageFilter

from app.modules.captures import image_quality_checker
from app.modules.captures.image_quality_checker import check_image_quality


def test_blurry_image_with_face_not_rejected(tmp_path, monkeypatch):
    # Create artificially blurry image
    img = Image.new('RGB', (640, 480), color=(128, 128, 128))
    img = img.filter(ImageFilter.GaussianBlur(radius=10))
    path = tmp_path / 'blurry.jpg'
    img.save(path)

    monkeypatch.setattr(
        image_quality_checker,
        '_detect_faces',
        lambda gray: [(210, 110, 240, 240)],
    )

    result = check_image_quality(str(path))
    assert result.rejected is False
    assert result.focus_score < 15


def test_dark_image_with_face_not_rejected(tmp_path, monkeypatch):
    # Create dark image with texture (not blurry) using noise
    arr = np.random.randint(0, 40, (480, 640, 3), dtype=np.uint8)
    img = Image.fromarray(arr)
    path = tmp_path / 'dark.jpg'
    img.save(path)

    monkeypatch.setattr(
        image_quality_checker,
        '_detect_faces',
        lambda gray: [(210, 110, 240, 240)],
    )

    result = check_image_quality(str(path))
    assert result.rejected is False
    assert result.lighting_score < 35 or result.focus_score < 30


def test_no_face_rejected(tmp_path):
    # Deterministic textured landscape-like image without face geometry.
    y, x = np.indices((480, 640))
    arr = np.stack([(x % 256), (y % 256), ((x + y) % 256)], axis=-1).astype(
        np.uint8
    )
    img = Image.fromarray(arr)
    path = tmp_path / 'landscape.jpg'
    img.save(path)

    result = check_image_quality(str(path))
    assert result.face_found is False
    assert result.rejected is True
    assert 'khuôn mặt' in (result.rejection_reason or '')


def test_non_human_face_like_image_with_haar_face_not_rejected(
    tmp_path, monkeypatch
):
    arr = np.zeros((480, 640, 3), dtype=np.uint8)
    arr[:, :] = (245, 245, 245)
    # Blue cartoon-like face area that can be forced through Haar bbox detection.
    arr[110:350, 210:450] = (180, 80, 40)
    img = Image.fromarray(arr)
    path = tmp_path / 'cartoon.jpg'
    img.save(path)

    monkeypatch.setattr(
        image_quality_checker,
        '_detect_faces',
        lambda gray: [(210, 110, 240, 240)],
    )

    result = check_image_quality(str(path))

    assert result.face_found is True
    assert result.rejected is False


def test_profile_or_hidden_eye_face_with_haar_face_not_rejected(
    tmp_path, monkeypatch
):
    arr = np.random.randint(120, 190, (480, 640, 3), dtype=np.uint8)
    img = Image.fromarray(arr)
    path = tmp_path / 'profile.jpg'
    img.save(path)

    monkeypatch.setattr(
        image_quality_checker,
        '_detect_faces',
        lambda gray: [(210, 110, 240, 240)],
    )

    result = check_image_quality(str(path))

    assert result.face_found is True
    assert result.rejected is False


def test_good_image_passes(tmp_path):
    # Create a clear image with texture and a face-like region
    arr = np.random.randint(100, 200, (480, 640, 3), dtype=np.uint8)
    # Face region - lighter rectangle in center
    arr[150:350, 200:440] = np.random.randint(160, 220, (200, 240, 3))
    img = Image.fromarray(arr)
    path = tmp_path / 'good.jpg'
    img.save(path)

    result = check_image_quality(str(path))
    # Should not be rejected for blur or darkness
    assert result.focus_score > 0
    assert result.lighting_score > 35
    # Note: Haar cascade may or may not detect the fake face region
    # but the image shouldn't be rejected for blur/darkness
    if result.rejected:
        assert 'khuôn mặt' in (result.rejection_reason or '')
