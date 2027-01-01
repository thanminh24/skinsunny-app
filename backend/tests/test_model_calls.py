"""How the server talks to the chat model, label reader and photo service."""

from __future__ import annotations

import base64
import json
from types import SimpleNamespace

import httpx
import pytest
from fastapi import HTTPException

from app.core import llm_client
from app.core.config import settings
from app.modules.captures import analysis_engine
from app.modules.products import vlm_ocr

MESSAGES = [{'role': 'user', 'content': 'hi'}]


def use_answers(monkeypatch, module, answer) -> list[httpx.Request]:
    """Sends every request of a module to `answer`; returns the requests."""
    sent: list[httpx.Request] = []

    def handle(request: httpx.Request) -> httpx.Response:
        sent.append(request)
        return answer(request, len(sent))

    real = httpx.Client

    def client(**options):
        return real(transport=httpx.MockTransport(handle), **options)

    fake = SimpleNamespace(**{**vars(httpx), 'Client': client})
    monkeypatch.setattr(module, 'httpx', fake)
    return sent


@pytest.fixture
def keys(monkeypatch):
    monkeypatch.setattr(settings, 'openrouter_enabled', True)
    monkeypatch.setattr(settings, 'openrouter_api_key', 'first')
    monkeypatch.setattr(settings, 'openrouter_api_key_fallback', 'second')


def reply(text: str) -> httpx.Response:
    return httpx.Response(
        200, json={'choices': [{'message': {'content': text}}]}
    )


@pytest.mark.parametrize('status', [402, 429, 503])
def test_chat_moves_to_the_next_key_then_model(monkeypatch, keys, status):
    def answer(request, count):
        return reply('ok') if count == 3 else httpx.Response(status)

    sent = use_answers(monkeypatch, llm_client, answer)
    assert llm_client.chat(MESSAGES, model='mine') == 'ok'
    used = [request.headers['authorization'] for request in sent]
    assert used == ['Bearer first', 'Bearer second', 'Bearer first']
    models = [json.loads(request.content)['model'] for request in sent]
    assert models[:2] == ['mine', 'mine']
    assert models[2] != 'mine'


def test_chat_does_not_repeat_a_refused_request(monkeypatch, keys):
    sent = use_answers(
        monkeypatch, llm_client, lambda request, count: httpx.Response(401)
    )
    with pytest.raises(RuntimeError, match='LLM API error: 401'):
        llm_client.chat(MESSAGES)
    assert len(sent) == 1


def test_chat_does_not_repeat_a_timeout(monkeypatch, keys):
    def answer(request, count):
        raise httpx.ReadTimeout('slow')

    sent = use_answers(monkeypatch, llm_client, answer)
    with pytest.raises(RuntimeError, match='timed out'):
        llm_client.chat(MESSAGES)
    assert len(sent) == 1


def test_chat_reports_when_every_model_is_busy(monkeypatch, keys):
    use_answers(
        monkeypatch, llm_client, lambda request, count: httpx.Response(429)
    )
    with pytest.raises(RuntimeError, match='LLM API error: 429'):
        llm_client.chat(MESSAGES)


@pytest.mark.parametrize('field', ['openrouter_enabled', 'openrouter_api_key'])
def test_chat_needs_its_settings(monkeypatch, keys, field):
    monkeypatch.setattr(settings, field, None)
    with pytest.raises(RuntimeError, match='disabled|not configured'):
        llm_client.chat(MESSAGES)


def read_label(monkeypatch, answer: dict, **source):
    calls = []

    def chat(**options):
        calls.append(options)
        return json.dumps(answer)

    monkeypatch.setattr(vlm_ocr, 'llm_chat', chat)
    options = {'image_url': None, 'raw_text': None, **source}
    reader = next(
        item
        for item in vars(vlm_ocr).values()
        if isinstance(item, type) and hasattr(item, '_extract_openrouter')
    )
    return reader()._extract_openrouter(**options), calls


def test_label_reader_sends_the_picture_and_checks_the_reply(monkeypatch):
    answer = {
        'brand': 'B',
        'product_name': 'P',
        'category': 'made up',
        'ingredients': [{'name': 'Retinol', 'dosage': '1%'}],
    }
    result, calls = read_label(
        monkeypatch, answer, image_bytes=b'x', mime_type='image/png'
    )
    parts = calls[0]['messages'][0]['content']
    assert 'Làm sạch' in parts[0]['text']
    assert parts[1]['image_url']['url'] == 'data:image/png;base64,eA=='
    assert (result.brand, result.category) == ('B', None)
    assert result.is_dermatology_relevant is True
    assert [item.name for item in result.ingredients] == ['Retinol']


def test_label_reader_takes_text_and_refuses_the_rest(monkeypatch):
    result, calls = read_label(monkeypatch, {}, raw_text='Aqua, Retinol')
    assert 'Aqua, Retinol' in calls[0]['messages'][0]['content'][1]['text']
    assert result.inci_text == 'Aqua, Retinol'
    with pytest.raises(RuntimeError, match='required for OCR'):
        read_label(monkeypatch, {})
    with pytest.raises(RuntimeError, match='not appear to be an image'):
        read_label(monkeypatch, {}, image_bytes=b'x', mime_type='text/plain')


PROBS = {'ACNE ON FACE': 0.5, 'LARGE PORES ON FACE': 0.3}


def analyse(monkeypatch, tmp_path, answer: httpx.Response, name='photo.JPG'):
    photo = tmp_path / name
    photo.write_bytes(b'photo')
    sent = use_answers(
        monkeypatch, analysis_engine, lambda request, count: answer
    )
    engine = next(
        item
        for item in vars(analysis_engine).values()
        if isinstance(item, type) and hasattr(item, '_call_ai_service')
    )()
    capture, user = SimpleNamespace(id='c'), SimpleNamespace(id='u')
    result = engine._call_ai_service(capture, user, str(photo))
    return result, json.loads(sent[0].content)


def test_photo_service_answer_becomes_scores(monkeypatch, tmp_path):
    body = {'face_problems': PROBS, 'top_problem': 'ACNE ON FACE'}
    clear, request = analyse(
        monkeypatch, tmp_path, httpx.Response(200, json=body)
    )
    assert base64.b64decode(request['image_b64']) == b'photo'
    assert request['image_format'] == 'jpeg'
    regions = [{'x': 1}] * 4
    marked, _ = analyse(
        monkeypatch,
        tmp_path,
        httpx.Response(
            200, json={**body, 'acne_regions': regions, 'acne_area_ratio': 0.02}
        ),
    )
    assert marked.acne_score == max(15, clear.acne_score - 9)
    assert marked.pores_score == clear.pores_score
    assert marked.face_condition_top1 == {'ACNE ON FACE': 0.0}
    assert marked.acne_regions == regions


@pytest.mark.parametrize(
    ('answer', 'code', 'detail'),
    [
        (httpx.Response(422, json={'detail': 'No face'}), 422, 'No face'),
        (httpx.Response(500, text='broken'), 500, 'broken'),
        (httpx.Response(200, json={}), 503, 'did not return'),
    ],
)
def test_photo_service_errors_reach_the_user(
    monkeypatch, tmp_path, answer, code, detail
):
    with pytest.raises(HTTPException) as error:
        analyse(monkeypatch, tmp_path, answer)
    assert error.value.status_code == code
    assert detail in error.value.detail
