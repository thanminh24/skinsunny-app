"""Score mapping: converts 15-class classifier probabilities to 7 skin metric scores."""

from __future__ import annotations

SCORE_MAPPING: dict[str, list[tuple[str, float, str]]] = {
    "acne_score": [
        ("HORMONAL ACNE", 1.5, "negative"),
        ("BLACKHEADS", 0.8, "negative"),
        ("SEBACEOUS FILAMENTS", 0.5, "negative"),
        ("RAZOR BUMPS", 0.5, "negative"),
    ],
    "pores_score": [
        ("LARGE PORES ON FACE", 1.5, "negative"),
        ("BLACKHEADS", 0.7, "negative"),
        ("OILY SKIN", 0.5, "negative"),
    ],
    "hydration_score": [
        ("DRY SKIN", 1.5, "negative"),
        ("ROUGH TEXTURE ON FACE", 0.5, "negative"),
    ],
    "brightness_score": [
        ("DULL SKIN", 1.2, "negative"),
        ("DARK SPOTS ON FACE", 0.8, "negative"),
        ("DARK CIRCLES ON FACE", 0.5, "negative"),
    ],
    "dark_spots_score": [
        ("DARK SPOTS ON FACE", 1.5, "negative"),
        ("DARK CIRCLES ON FACE", 0.8, "negative"),
    ],
    "wrinkle_score": [
        ("FOREHEAD WRINKLES", 1.2, "negative"),
        ("UNDER-EYE WRINKLES", 1.2, "negative"),
        ("EYE BAGS", 0.6, "negative"),
    ],
    "texture_score": [
        ("ROUGH TEXTURE ON FACE", 1.5, "negative"),
        ("OILY SKIN", 0.7, "negative"),
        ("FACE REDNESS", 0.5, "negative"),
    ],
}


def probs_to_score(field: str, probs: dict[str, float]) -> int:
    """Convert classifier probabilities to a 0-100 score.

    Higher probability of negative conditions = lower score.
    Uses non-linear mapping so small probabilities still affect the score.
    """
    mappings = SCORE_MAPPING.get(field, [])
    penalty = 0.0
    for class_name, weight, direction in mappings:
        p = probs.get(class_name, 0.0)
        if direction == "negative":
            penalty += (p ** 0.7) * weight * 45
    raw = 100 - penalty
    return int(max(15, min(98, raw)))
