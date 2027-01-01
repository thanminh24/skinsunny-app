"""Unified LLM client via OpenRouter — used by chat, routines, OCR, and analysis.

OpenRouter provides OpenAI-compatible API with 200+ models.
Free tier: ~200 req/day, no credit card needed.
"""

from __future__ import annotations

import json
import logging
import time
from typing import Any

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

# Ordered fallback chain: tried in sequence when the primary model fails with 402/429/503.
# Only text/chat models here (not multimodal) — vision calls pass an explicit model.
_RETRY_STATUSES = (402, 429, 503)
_FALLBACK_MODELS = [
    'google/gemma-4-31b-it:free',
    'liquid/lfm-2.5-1.2b-instruct:free',
]


def _call_once(
    client: httpx.Client,
    model: str,
    payload: dict[str, Any],
    timeout: float,
    start: float,
) -> str:
    """Single attempt against one model. Raises RuntimeError on any failure."""
    payload = {**payload, 'model': model}
    resp = client.post('/chat/completions', json=payload, timeout=timeout)
    resp.raise_for_status()
    data = resp.json()
    elapsed = time.monotonic() - start
    usage = data.get('usage', {})
    logger.info(
        'LLM call: model=%s, tokens=%s, time=%.2fs',
        model,
        usage.get('total_tokens', '?'),
        elapsed,
    )
    msg = data['choices'][0]['message']
    # Some reasoning/thinking models return content=None with text in other fields
    content = (
        msg.get('content') or msg.get('text') or msg.get('reasoning') or ''
    )
    if not content:
        raise RuntimeError('LLM returned empty response')
    return content


def _check_settings() -> None:
    if not settings.openrouter_enabled:
        raise RuntimeError('OpenRouter is disabled in the settings')
    if not settings.openrouter_api_key:
        raise RuntimeError('The OpenRouter key is not configured')


def _attempts(model: str | None) -> list[tuple[str, int, str]]:
    """Lists what to try in order: each model with each key."""
    primary = model or settings.openrouter_chat_model
    models = list(dict.fromkeys([primary, *_FALLBACK_MODELS]))
    keys = [settings.openrouter_api_key]
    if settings.openrouter_api_key_fallback:
        keys.append(settings.openrouter_api_key_fallback)
    return [(m, i, key) for m in models for i, key in enumerate(keys)]


def _open_client(api_key: str, timeout: float) -> httpx.Client:
    return httpx.Client(
        base_url=settings.openrouter_base_url,
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
            'HTTP-Referer': settings.public_base_url,
            'X-Title': settings.app_name,
        },
        timeout=timeout,
    )


def _log_failure(model: str, key_index: int, start: float, what: object):
    elapsed = time.monotonic() - start
    logger.warning(
        'LLM failure on %s (key %d) after %.2fs: %s',
        model,
        key_index,
        elapsed,
        what,
    )


def _try_all(attempts: list[tuple[str, int, str]], payload: dict) -> str:
    """Returns the first reply.

    A refusal for credit, rate or load moves on to the next key, then the
    next model. Timeouts and unreadable replies are not tried again.
    """
    timeout = float(settings.ai_service_timeout)
    start = time.monotonic()
    last_exc = RuntimeError('All LLM models/keys exhausted')
    for model, key_index, api_key in attempts:
        try:
            with _open_client(api_key, timeout) as client:
                return _call_once(client, model, payload, timeout, start)
        except httpx.TimeoutException as exc:
            _log_failure(model, key_index, start, exc)
            raise RuntimeError(
                f'LLM request timed out after {timeout}s'
            ) from exc
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            reply = exc.response.text[:200]
            _log_failure(model, key_index, start, f'HTTP {status}: {reply}')
            last_exc = RuntimeError(f'LLM API error: {status}')
            if status not in _RETRY_STATUSES:
                raise last_exc from exc
        except (KeyError, IndexError) as exc:
            _log_failure(model, key_index, start, exc)
            raise RuntimeError(
                f'Unexpected LLM response format: {exc}'
            ) from exc
    raise last_exc


def chat(
    messages: list[dict[str, Any]],
    model: str | None = None,
    temperature: float = 0.5,
    max_tokens: int = 300,
    response_format: dict | None = None,
) -> str:
    """Send a chat completion request. Returns the reply text.

    Tries the configured model first, then falls back through _FALLBACK_MODELS
    on 402 (insufficient credits) or 429 (rate-limited) responses.

    Args:
        messages: [{"role": "system"|"user"|"assistant", "content": "..."}].
            For multimodal models, content may be an OpenAI-compatible parts list.
        model: OpenRouter model ID (default: settings.openrouter_chat_model)
        temperature: 0.0-2.0
        max_tokens: Max output tokens
        response_format: Optional {"type": "json_object"} for structured output

    Returns:
        The assistant's reply text.

    Raises:
        RuntimeError: On API failure or unexpected response format.
    """
    _check_settings()
    payload: dict[str, Any] = {
        'messages': messages,
        'temperature': temperature,
        'max_tokens': max_tokens,
    }
    if response_format:
        payload['response_format'] = response_format
    return _try_all(_attempts(model), payload)


def chat_with_json_output(
    messages: list[dict[str, str]],
    model: str | None = None,
    temperature: float = 0.0,
    max_tokens: int = 500,
) -> dict[str, Any]:
    """Chat completion with structured JSON output. Returns parsed dict."""
    raw = chat(
        messages=messages,
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
        response_format={'type': 'json_object'},
    )
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Try to extract JSON from markdown fences
        import re

        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise RuntimeError(f'LLM did not return valid JSON: {raw[:500]}')
