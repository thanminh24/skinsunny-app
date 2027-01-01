from app.modules.products.vlm_ocr import _parse_bool


def test_parse_bool_handles_string_false():
    assert _parse_bool('false', default=True) is False
    assert _parse_bool('False', default=True) is False
    assert _parse_bool('true', default=False) is True


def test_parse_bool_defaults_when_missing():
    assert _parse_bool(None, default=True) is True
    assert _parse_bool(None, default=False) is False
