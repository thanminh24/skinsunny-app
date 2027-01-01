"""Face zone breakdown from classifier probabilities."""

from __future__ import annotations

from typing import Any

FACE_ZONES = ['forehead', 'nose', 'left_cheek', 'right_cheek', 'chin']

ZONE_CLASS_MAP: dict[str, list[str]] = {
    'forehead': ['FOREHEAD WRINKLES', 'OILY SKIN', 'BLACKHEADS'],
    'nose': [
        'LARGE PORES ON FACE',
        'BLACKHEADS',
        'SEBACEOUS FILAMENTS',
        'OILY SKIN',
    ],
    'left_cheek': [
        'HORMONAL ACNE',
        'DARK SPOTS ON FACE',
        'FACE REDNESS',
        'ROUGH TEXTURE ON FACE',
    ],
    'right_cheek': [
        'HORMONAL ACNE',
        'DARK SPOTS ON FACE',
        'FACE REDNESS',
        'ROUGH TEXTURE ON FACE',
    ],
    'chin': ['HORMONAL ACNE', 'BLACKHEADS', 'RAZOR BUMPS'],
    'eye_area': ['DARK CIRCLES ON FACE', 'EYE BAGS', 'UNDER-EYE WRINKLES'],
}


def build_zone_breakdown_from_probs(
    probs: dict[str, float], scores: dict[str, int]
) -> list[dict[str, Any]]:
    """Build zone breakdown using actual AI-detected problem probabilities."""
    detected_zones: list[dict[str, Any]] = []

    for zone, relevant_classes in ZONE_CLASS_MAP.items():
        if zone not in FACE_ZONES and zone != 'eye_area':
            continue

        top_issue = 'balanced'
        top_prob = 0.0
        total_penalty = 0.0

        for class_name in relevant_classes:
            p = probs.get(class_name, 0.0)
            if p > top_prob and p > 0.15:
                top_prob = p
                top_issue = class_name.replace('_', ' ').title()
            total_penalty += p * 35

        zone_score = int(max(20, min(98, 100 - total_penalty)))

        detected_zones.append(
            {
                'zone': zone if zone in FACE_ZONES else 'eye_area',
                'score': zone_score,
                'issue': top_issue if top_prob > 0.15 else 'balanced',
                'confidence': round(top_prob, 3),
            }
        )

    return detected_zones


def build_zone_breakdown_map(
    zones: list[dict[str, Any]],
    acne_severity: str | None,
    acne_severity_confidence: float,
    face_condition_top1: dict[str, float] | None,
    acne_regions_count: int,
    acne_regions: list[dict[str, Any]] | None = None,
) -> dict[str, dict[str, Any]]:
    """Build the zone_breakdown dict for the analysis response."""
    zone_map = {
        item['zone']: {
            'score': item['score'],
            'issue': item['issue'],
            'tip': f'Ưu tiên chăm sóc vùng {item["zone"]} với routine nhẹ và theo dõi tiếp 7 ngày.',
        }
        for item in zones
        if item.get('zone') in FACE_ZONES
    }
    zone_map['model_details'] = {
        'acne_severity': acne_severity or 'Unavailable',
        'acne_severity_confidence': acne_severity_confidence,
        'face_condition_top1': face_condition_top1 or {},
        'detected_acne_regions': acne_regions_count,
        'acne_regions': acne_regions or [],
    }
    return zone_map
