import json

from app.core.config import settings
from app.modules.products.vlm_ocr import VLMIngredientExtractor


def test_mock_vlm_ocr_parses_ingredient_text(monkeypatch):
    monkeypatch.setattr(settings, 'vlm_ocr_provider', 'mock')
    extractor = VLMIngredientExtractor()
    result = extractor.extract(
        raw_text='Water, Glycerin, Niacinamide, Panthenol, Glycerin'
    )
    assert result.provider == 'mock'
    assert [item.name for item in result.ingredients] == [
        'Water',
        'Glycerin',
        'Niacinamide',
        'Panthenol',
    ]


def test_openrouter_vlm_ocr_parses_json_response(monkeypatch):
    monkeypatch.setattr(settings, 'vlm_ocr_provider', 'openrouter')
    monkeypatch.setattr(settings, 'openrouter_enabled', True)
    monkeypatch.setattr(settings, 'vlm_ocr_model', 'google/gemini-2.5-flash')

    def dummy_llm_chat(messages, model=None, response_format=None, **kwargs):
        assert model == 'google/gemini-2.5-flash'
        assert response_format == {'type': 'json_object'}
        assert messages[0]['content'][1]['type'] == 'image_url'
        return json.dumps(
            {
                'brand': 'SkinSunny',
                'product_name': 'Barrier Serum',
                'inci_text': 'Water, Glycerin, Niacinamide',
                'ingredients': ['Water', 'Glycerin', 'Niacinamide'],
                'is_dermatology_relevant': True,
            }
        )

    monkeypatch.setattr('app.modules.products.vlm_ocr.llm_chat', dummy_llm_chat)

    extractor = VLMIngredientExtractor()
    result = extractor.extract(
        image_bytes=b'fake-image-bytes', mime_type='image/jpeg'
    )
    assert result.provider == 'openrouter'
    assert result.brand == 'SkinSunny'
    assert result.product_name == 'Barrier Serum'
    assert [item.name for item in result.ingredients] == [
        'Water',
        'Glycerin',
        'Niacinamide',
    ]
    assert result.is_dermatology_relevant is True
