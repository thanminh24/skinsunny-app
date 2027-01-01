"""Build AI summary and recommendations from analysis artifacts."""

from __future__ import annotations

import math
from statistics import mean

from app.modules.users.models import User


def build_summary(artifacts, user: User) -> str:
    """Build a rich, personalized summary using actual AI-detected problems."""
    top_probs = artifacts.face_condition_top1 or {}
    top_problem = next(iter(top_probs), 'Unknown') if top_probs else 'Unknown'

    detected_concerns = []
    if artifacts.acne_score < 60:
        detected_concerns.append('mụn')
    if artifacts.dark_spots_score < 60:
        detected_concerns.append('thâm/nám')
    if artifacts.wrinkle_score < 60:
        detected_concerns.append('nếp nhăn')
    if artifacts.hydration_score < 60:
        detected_concerns.append('thiếu ẩm')
    if artifacts.pores_score < 60:
        detected_concerns.append('lỗ chân lông to')
    if artifacts.texture_score < 60:
        detected_concerns.append('sần sùi')
    if artifacts.brightness_score < 60:
        detected_concerns.append('xỉn màu')

    concern_text = (
        ', '.join(detected_concerns)
        if detected_concerns
        else 'da khỏe, không có vấn đề nghiêm trọng'
    )

    severity_text = artifacts.acne_severity or 'Không phát hiện mụn'
    if severity_text == 'Unavailable':
        severity_text = 'Không phát hiện mụn'

    overall = int(
        mean(
            [
                artifacts.hydration_score,
                artifacts.brightness_score,
                artifacts.texture_score,
                artifacts.pores_score,
                artifacts.acne_score,
                artifacts.dark_spots_score,
                artifacts.wrinkle_score,
            ]
        )
    )

    if overall >= 80:
        assessment = 'Da bạn đang ở trạng thái rất tốt'
    elif overall >= 65:
        assessment = 'Da bạn ở mức khá, cần cải thiện một số điểm'
    elif overall >= 50:
        assessment = 'Da bạn cần được chăm sóc đặc biệt'
    else:
        assessment = 'Da bạn đang gặp nhiều vấn đề, cần routine chuyên sâu'

    acne_count = len(artifacts.acne_regions or [])
    acne_info = f' Phát hiện {acne_count} vùng mụn.' if acne_count > 0 else ''

    return (
        f'{assessment}. Điểm tổng {overall}/100. '
        f'Vấn đề chính: {concern_text}.'
        f'{acne_info} '
        f'Mức độ mụn: {severity_text}.'
    )


def build_recommendations(artifacts, user: User) -> list[str]:
    """Build personalized recommendations based on actual detected problems."""
    recs: list[str] = []

    top_probs = artifacts.face_condition_top1 or {}
    top_problem = next(iter(top_probs), '').upper() if top_probs else ''

    from app.modules.routines.skincare_knowledge_base import KNOWLEDGE_BASE

    kb = KNOWLEDGE_BASE.get(top_problem)
    if kb and top_problem:
        key_ings = kb.get('key_ingredients', [])
        if key_ings:
            ing_names = ', '.join([i['common'] for i in key_ings[:3]])
            recs.append(
                f'Vấn đề phát hiện: {kb["display_name"]}. Thành phần chính: {ing_names}.'
            )

    if artifacts.hydration_score < 60:
        recs.append(
            'Tăng cường dưỡng ẩm với sản phẩm chứa Hyaluronic Acid hoặc Ceramide.'
        )
    if artifacts.brightness_score < 60:
        recs.append(
            'Sử dụng Vitamin C buổi sáng và đừng quên chống nắng SPF 30+.'
        )
    if artifacts.acne_score < 60:
        recs.append(
            'Thêm BHA (Salicylic Acid) 2% vào routine buổi tối, 2-3 lần/tuần.'
        )
    if artifacts.texture_score < 60:
        recs.append('Tẩy tế bào chết nhẹ nhàng với AHA 1-2 lần/tuần.')
    if artifacts.wrinkle_score < 60:
        recs.append('Bắt đầu Retinol 0.25% vào buổi tối, xen kẽ với BHA.')
    if artifacts.dark_spots_score < 60:
        recs.append('Dùng Niacinamide 5% hoặc Azelaic Acid để làm mờ thâm.')
    if artifacts.pores_score < 60:
        recs.append(
            'Kiểm soát dầu với Niacinamide và đất sét (clay mask) 2 lần/tuần.'
        )

    if not recs:
        recs.append(
            'Da bạn đang ở trạng thái tốt. Duy trì routine hiện tại và chống nắng đều đặn.'
        )

    return recs


def estimate_skin_age(overall_score: int) -> int:
    return 20 + max(0, math.floor((100 - overall_score) / 4))
