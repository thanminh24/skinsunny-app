"""The chat without AI reads whole words, with or without accents."""

from __future__ import annotations

import pytest

from app.modules.ai_chat.chat_engine import _detect_concern


@pytest.mark.parametrize(
    ('text', 'concern'),
    [
        ('da dầu có nên dùng retinol không?', 'oil'),
        ('da dau co nen dung retinol khong?', 'oil'),
        ('tôi có nên dùng retinol không?', 'ingredient'),
        ('da khô bong tróc', 'dry'),
        ('da kho qua', 'dry'),
        ('tôi bị thâm và nám', 'dark_spot'),
        ('chào bạn, tôi là nam, da nhờn', 'oil'),
        ('mặt tôi bị đỏ và rát', 'irritation'),
        ('bi do va ngua', 'irritation'),
        ('what do i use for my skin?', None),
        ('do thời tiết nên da xấu đi', None),
        ('da rat xau', None),
        ('mụn đầu đen', 'acne'),
        ('bi mun dau den', 'acne'),
        ('is niacinamide good?', 'ingredient'),
    ],
)
def test_concern_is_read_from_whole_words(text, concern):
    assert _detect_concern(text) == concern
