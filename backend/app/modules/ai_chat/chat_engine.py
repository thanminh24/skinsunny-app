from __future__ import annotations

import logging
import re
import unicodedata

from app.core.config import settings
from app.core.llm_client import chat as llm_chat
from app.modules.users.models import User

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are SkinSunny AI, a friendly skincare and dermatology education assistant.
Rules:
- Greet the user warmly when they say hello or greet you; keep it brief and invite them to ask a skincare question.
- Answer questions about skin health, skincare routines, cosmetic ingredients, product conflicts, symptoms to monitor, and when to seek care.
- Use the provided user context when relevant, but do not invent diagnoses or prescription medication plans.
- IMPORTANT: If the question is NOT about skin, beauty, cosmetics, or personal care, politely decline in one sentence and redirect to skincare. Do not attempt to answer it.
- Do not provide a definitive medical diagnosis. For severe pain, infection signs, rapidly spreading symptoms, bleeding, fever, or persistent problems, recommend seeing a dermatologist.
- CRITICAL: Reply in Vietnamese with FULL diacritical marks (dấu tiếng Việt đầy đủ). Never omit tones or diacritics. Use correct Vietnamese orthography at all times.
- Keep replies concise. Use plain sentences or simple bullet points with "-". Do NOT use markdown bold (**text**) or headers (#).
- Answer the latest user question directly. Avoid repeating the same generic introduction across turns."""

# Skincare topic clusters for history relevance filtering
_TOPIC_CLUSTERS: dict[str, frozenset[str]] = {
    'acne': frozenset(
        {
            'mụn',
            'acne',
            'pimple',
            'mun',
            'bha',
            'salicylic',
            'benzoyl',
            'đầu đen',
            'nhân mụn',
        }
    ),
    'dark_spot': frozenset(
        {
            'thâm',
            'nám',
            'tham',
            'nam',
            'dark spot',
            'niacinamide',
            'kojic',
            'sạm',
            'hyperpigmentation',
        }
    ),
    'dry': frozenset(
        {
            'khô',
            'kho',
            'dry',
            'ceramide',
            'hyaluronic',
            'glycerin',
            'bong tróc',
            'căng da',
        }
    ),
    'oily': frozenset(
        {'dầu', 'dau', 'nhờn', 'oily', 'sebum', 'clay mask', 'kiểm soát dầu'}
    ),
    'wrinkle': frozenset(
        {
            'nếp nhăn',
            'lão hóa',
            'retinol',
            'retinoid',
            'collagen',
            'anti-aging',
            'peptide',
        }
    ),
    'sunscreen': frozenset(
        {'chống nắng', 'spf', 'sunscreen', 'uv', 'kem chống nắng'}
    ),
    'cleanser': frozenset(
        {'rửa mặt', 'cleanser', 'tẩy trang', 'foam', 'micellar', 'sữa rửa'}
    ),
    'ingredient': frozenset(
        {
            'thành phần',
            'ingredient',
            'serum',
            'toner',
            'vitamin c',
            'aha',
            'pha',
        }
    ),
    'routine': frozenset(
        {
            'routine',
            'bước',
            'skincare',
            'buổi sáng',
            'buổi tối',
            'step',
            'quy trình',
        }
    ),
    'sensitive': frozenset(
        {'kích ứng', 'nhạy cảm', 'sensitive', 'đỏ da', 'rát', 'ngứa', 'dị ứng'}
    ),
}

# Regex to detect obviously off-topic technical/non-beauty content
_OFF_TOPIC_RE = re.compile(
    r'\bdef \w+\s*\(|\bfunction\s*\w*\s*\(|'  # code functions
    r'\bimport \w+|\bfrom \w+ import|'  # Python imports
    r'\bclass \w+:|public\s+static|'  # class definitions
    r'\bSELECT\b.+\bFROM\b|\bINSERT INTO\b|'  # SQL
    r'<html|<div|<body|<script|'  # HTML
    r'\bconsole\.log\(|\bprint\(|'  # debug statements
    r'#include\s*<|#define\s+\w+|'  # C/C++
    r'\bnpm install\b|\bpip install\b|'  # package managers
    r'\bgit\s+(commit|push|pull|clone)\b',  # git commands
    re.IGNORECASE,
)

_OFF_TOPIC_REPLY = (
    'Mình chỉ hỗ trợ các câu hỏi về da liễu, skincare và mỹ phẩm. '
    'Bạn có muốn hỏi về mụn, thâm, dưỡng ẩm, chống nắng hoặc thành phần mỹ phẩm không?',
    'routine_card',
)


def _strip_markdown_bold(text: str) -> str:
    """Remove **bold** markers while keeping the text content."""
    return re.sub(r'\*\*(.+?)\*\*', r'\1', text)


def _extract_topics(text: str) -> set[str]:
    """Return which topic clusters the text touches."""
    lower = text.lower()
    return {
        topic
        for topic, keywords in _TOPIC_CLUSTERS.items()
        if any(kw in lower for kw in keywords)
    }


def _filter_relevant_history(message: str, history: list[dict]) -> list[dict]:
    """Keep only history turns that share a topic with the current message.

    Always preserves the last 2 turns unconditionally for conversational
    continuity (follow-up questions, pronoun references, etc.).
    Caps total at 8 turns to limit token spend.
    """
    if not history:
        return []

    current_topics = _extract_topics(message)
    last_two = history[-2:] if len(history) >= 2 else history

    if not current_topics:
        # No recognised topic — use only the immediate prior context
        return last_two

    relevant: list[dict] = []
    for turn in history[:-2]:  # older turns need topic match
        if _extract_topics(turn['content']) & current_topics:
            relevant.append(turn)

    filtered = relevant[-6:] + last_two  # at most 8 turns total
    return filtered


def generate_reply(
    user: User,
    message: str,
    context: dict | None = None,
    history: list[dict] | None = None,
) -> tuple[str, str]:
    """Generate a skincare answer via OpenRouter with keyword fallback.

    Args:
        user: Authenticated user.
        message: The user's latest message.
        context: Routine/product/condition context dict.
        history: Previous turns as [{"role": "user"|"assistant", "content": "..."}].
    """
    context = context or {}
    history = history or []

    # Guard: block obviously off-topic requests (code, SQL, etc.) before LLM call
    if _OFF_TOPIC_RE.search(message):
        return _OFF_TOPIC_REPLY

    # Short-circuit: handle pure greetings locally to avoid wasting LLM tokens
    if _is_greeting(message) and not history:
        name = (user.full_name or '').split()[0] or 'bạn'
        return (
            f'Xin chào {name}! Mình là SkinSunny AI — trợ lý skincare của bạn. '
            'Bạn muốn hỏi về mụn, dưỡng ẩm, chống nắng, hay vấn đề da nào khác không?',
            'routine_card',
        )

    # Filter history to topic-relevant turns only
    relevant_history = _filter_relevant_history(message, history)
    user_ctx = _build_user_context(user, context)

    if settings.openrouter_enabled:
        try:
            messages: list[dict] = [
                {'role': 'system', 'content': SYSTEM_PROMPT}
            ]
            if user_ctx:
                messages.append(
                    {'role': 'system', 'content': f'User context:\n{user_ctx}'}
                )
            messages.extend(relevant_history)
            messages.append({'role': 'user', 'content': message})

            reply_text = llm_chat(
                messages=messages, temperature=0.35, max_tokens=450
            )
            return _strip_markdown_bold(reply_text), 'routine_card'
        except Exception as exc:
            logger.warning('OpenRouter dermatology chat failed: %s', exc)

    return _keyword_fallback(user, message, context)


def _is_greeting(text: str) -> bool:
    """Return True if the message is purely a greeting with no skincare content."""
    normalized = text.strip().lower()
    greetings = (
        'chào',
        'chao',
        'hi',
        'hello',
        'hey',
        'xin chào',
        'xin chao',
        'alo',
        'helo',
    )
    return (
        any(
            normalized == g
            or normalized.startswith(g + ' ')
            or normalized.startswith(g + '!')
            for g in greetings
        )
        and len(normalized) < 40
    )


def _build_user_context(user: User, context: dict) -> str:
    parts = [
        f'Skin type: {user.skin_type or "unknown"}',
        f'Reported concerns: {", ".join(user.skin_concerns or []) or "none"}',
    ]
    if context.get('custom_routine_context'):
        parts.append('Saved personalized routine:')
        parts.append(str(context['custom_routine_context'])[:5000])
    elif context.get('condition_kb_context'):
        parts.append('Relevant skin condition knowledge base:')
        parts.append(str(context['condition_kb_context'])[:5000])
    if context.get('routine_name'):
        parts.append(f'Current routine: {context["routine_name"]}')
    if context.get('top_problems'):
        parts.append(
            f'Detected concerns: {", ".join(context["top_problems"][:3])}'
        )
    return '\n'.join(parts)


def _keyword_fallback(
    user: User, message: str, context: dict | None
) -> tuple[str, str]:
    context = context or {}
    skin_type = user.skin_type or 'chưa rõ loại da'
    text = message.lower()
    concern = _detect_concern(text)
    base = [f'Theo thông tin hiện có, da của bạn là {skin_type}.']
    if context.get('custom_routine_context'):
        base.append(
            '- Ưu tiên bám routine cá nhân hóa đang lưu, chỉ tăng tần suất treatment khi da dung nạp tốt.'
        )
    if context.get('condition_kb_context'):
        base.append(
            '- Kho tri thức hiện tại gợi ý làm sạch dịu, dưỡng ẩm phục hồi và chống nắng ban ngày.'
        )
    if concern == 'acne':
        base.extend(
            [
                '- Với mụn, hãy giữ routine gọn: sữa rửa mặt dịu, dưỡng ẩm mỏng nhẹ, chống nắng ban ngày.',
                '- Có thể cân nhắc BHA hoặc benzoyl peroxide tần suất thấp; dùng chậm và theo dõi khô rát.',
            ]
        )
    elif concern == 'dark_spot':
        base.extend(
            [
                '- Với thâm/nám, chống nắng là bước bắt buộc mỗi sáng và nên bôi lại khi ra ngoài.',
                '- Niacinamide, vitamin C hoặc azelaic acid có thể hỗ trợ đều màu, nhưng nên thêm từng hoạt chất.',
            ]
        )
    elif concern == 'dry':
        base.extend(
            [
                '- Với khô da, giảm tẩy tế bào chết/treatment mạnh trong vài ngày.',
                '- Tăng dưỡng ẩm có glycerin, HA, ceramide; khóa ẩm buổi tối nếu da bong tróc.',
            ]
        )
    elif concern == 'oil':
        base.extend(
            [
                '- Với da dầu nhờn, tránh rửa mặt quá nhiều vì dễ làm da tiết dầu bù hơn.',
                '- Ưu tiên gel dưỡng ẩm nhẹ, niacinamide và giấy thấm dầu khi cần.',
            ]
        )
    elif concern == 'irritation':
        base.extend(
            [
                '- Khi kích ứng, tạm dừng acid/retinoid/vitamin C mạnh và quay về routine phục hồi 3–5 ngày.',
                '- Nếu sưng nóng, đau, mụn mủ nặng hoặc lan nhanh, nên gặp bác sĩ da liễu.',
            ]
        )
    elif concern == 'ingredient':
        base.extend(
            [
                '- Hãy gửi tên thành phần hoặc sản phẩm cụ thể để mình kiểm tra cách kết hợp.',
                '- Nếu đang dùng treatment mạnh, luôn ưu tiên dưỡng ẩm và SPF buổi sáng.',
            ]
        )
    elif _is_skincare_related(text):
        base.extend(
            [
                '- Nên thay đổi routine từng bước một để biết da phản ứng với sản phẩm nào.',
                '- Nếu có treatment mới, thử 2–3 lần/tuần trước khi tăng tần suất.',
            ]
        )
    else:
        return _OFF_TOPIC_REPLY
    base.append(
        '- Nếu triệu chứng nặng, kéo dài hoặc có dấu hiệu nhiễm trùng, nên thăm khám da liễu.'
    )
    return '\n'.join(base), 'routine_card'


_CONCERN_WORDS = (
    ('acne', ('mụn', 'acne', 'đầu đen')),
    ('dark_spot', ('thâm', 'nám', 'sạm')),
    ('dry', ('khô', 'bong tróc', 'căng')),
    ('oil', ('dầu', 'nhờn')),
    ('irritation', ('kích ứng', 'rát', 'đỏ', 'ngứa')),
    (
        'ingredient',
        ('niacinamide', 'retinol', 'vitamin c', 'bha', 'aha', 'thành phần'),
    ),
)
# Typed without accents, "do", "rat" and "nam" are also common words, so the
# short ones need a word next to them.
_CONCERN_WORDS_NO_ACCENT = (
    ('acne', ('mun', 'acne', 'dau den')),
    ('dark_spot', ('tham', 'bi nam', 'tri nam', 'da sam', 'sam da')),
    ('dry', ('da kho', 'bi kho', 'kho da', 'bong troc', 'da cang')),
    ('oil', ('da dau', 'dau nhon', 'do dau', 'tiet dau', 'nhon')),
    (
        'irritation',
        ('kich ung', 'bi rat', 'nong rat', 'bi do', 'da do', 'man do', 'ngua'),
    ),
    (
        'ingredient',
        ('niacinamide', 'retinol', 'vitamin c', 'bha', 'aha', 'thanh phan'),
    ),
)


def _detect_concern(text: str) -> str | None:
    """Returns the first skin concern named in a lower-case message."""
    text = unicodedata.normalize('NFC', text)
    groups = _CONCERN_WORDS_NO_ACCENT if text.isascii() else _CONCERN_WORDS
    for concern, words in groups:
        pattern = '|'.join(re.escape(word) for word in words)
        if re.search(rf'\b(?:{pattern})\b', text):
            return concern
    return None


def _is_skincare_related(text: str) -> bool:
    keywords = (
        'da',
        'skincare',
        'routine',
        'kem',
        'serum',
        'sua rua mat',
        'sữa rửa mặt',
        'chong nang',
        'chống nắng',
        'duong am',
        'dưỡng ẩm',
    )
    return any(keyword in text for keyword in keywords)
