from __future__ import annotations

import logging

from app.core.config import settings
from app.core.llm_client import chat as llm_chat

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """Bạn là SkinSunny AI — chuyên gia skincare ảo thân thiện, trả lời bằng tiếng Việt.
Nhiệm vụ: Viết lại mô tả bước skincare ngắn gọn, cá nhân hóa theo loại da và vấn đề da của user.
Quy tắc:
- Giữ nguyên ý nghĩa bước skincare (cleanser, toner, serum, v.v.)
- Thêm tên hoạt chất cụ thể nếu phù hợp
- Ngắn gọn (≤30 từ mỗi bước)
- Thân thiện, khuyến khích user
- Không chẩn đoán y khoa"""


def personalize_routine_tips(
    steps: list[dict],
    skin_type: str | None,
    problems: list[str],
    routine_type: str,
) -> list[dict]:
    """Personalize routine step descriptions using OpenRouter.

    Args:
        steps: List of step dicts from routine_builder
        skin_type: User's skin type
        problems: List of detected skin problems
        routine_type: 'morning' or 'evening'

    Returns:
        Steps with personalized descriptions.
    """
    if not settings.openrouter_enabled:
        return steps

    try:
        return _call_gemini_for_tips(steps, skin_type, problems, routine_type)
    except Exception as exc:
        logger.warning(f'OpenRouter routine tips failed: {exc}')
        return steps


def _call_gemini_for_tips(
    steps: list[dict],
    skin_type: str | None,
    problems: list[str],
    routine_type: str,
) -> list[dict]:
    # Build compact prompt
    steps_text = '\n'.join(
        f'{i + 1}. [{s["category"]}] {s["description"]}'
        for i, s in enumerate(steps)
    )

    prompt = (
        f'Loại da: {skin_type or "thường"}\n'
        f'Vấn đề: {", ".join(problems) or "không có"}\n'
        f'Routine: {routine_type}\n'
        f'Các bước:\n{steps_text}\n\n'
        f'Viết lại mỗi bước ngắn gọn, cá nhân hóa. Trả về định dạng:\n'
        f'1. [category] description\n2. [category] description\n...'
    )

    text = llm_chat(
        messages=[
            {'role': 'system', 'content': SYSTEM_PROMPT},
            {'role': 'user', 'content': prompt},
        ],
        temperature=0.5,
        max_tokens=500,
    )
    if not text:
        return steps

    # Parse returned steps
    personalized = _parse_gemini_response(text, steps)
    return personalized if personalized else steps


def _parse_gemini_response(
    text: str, original_steps: list[dict]
) -> list[dict] | None:
    lines = [l.strip() for l in text.strip().split('\n') if l.strip()]
    result: list[dict] = []

    for i, line in enumerate(lines):
        if i >= len(original_steps):
            break
        # Remove leading number
        if '. ' in line[:4]:
            line = line.split('. ', 1)[1]
        # Extract [category] if present
        if line.startswith('[') and ']' in line:
            cat, desc = line.split(']', 1)
            cat = cat[1:].strip()
            desc = desc.strip()
        else:
            cat = original_steps[i].get('category', '')
            desc = line

        step = dict(original_steps[i])
        step['description'] = desc
        result.append(step)

    return result if len(result) == len(original_steps) else None
