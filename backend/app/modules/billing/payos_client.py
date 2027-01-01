"""PayOS payment integration — creates checkout links and verifies webhooks."""

from __future__ import annotations

import hashlib
import hmac
import logging
from typing import Any

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

PAYOS_API_URL = 'https://api-merchant.payos.vn/v2/payment-requests'


def _make_signature(data: dict, checksum_key: str) -> str:
    sorted_pairs = '&'.join(
        f'{k}={v}' for k, v in sorted(data.items()) if v is not None
    )
    return hmac.new(
        checksum_key.encode(), sorted_pairs.encode(), hashlib.sha256
    ).hexdigest()


def create_payment_link(
    order_code: int,
    amount: int,
    description: str,
    return_url: str,
    cancel_url: str,
) -> tuple[str, str] | None:
    if (
        not settings.payos_client_id
        or not settings.payos_api_key
        or not settings.payos_checksum_key
    ):
        logger.warning('PayOS credentials not configured')
        return None

    payload: dict[str, Any] = {
        'orderCode': order_code,
        'amount': amount,
        'description': description[:25],
        'returnUrl': return_url,
        'cancelUrl': cancel_url,
    }
    signature_data = {
        'amount': amount,
        'cancelUrl': cancel_url,
        'description': payload['description'],
        'orderCode': order_code,
        'returnUrl': return_url,
    }
    payload['signature'] = _make_signature(
        signature_data, settings.payos_checksum_key
    )

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                PAYOS_API_URL,
                json=payload,
                headers={
                    'x-client-id': settings.payos_client_id,
                    'x-api-key': settings.payos_api_key,
                    'Content-Type': 'application/json',
                },
            )
        data = resp.json()
        if data.get('code') == '00':
            checkout_url = data['data']['checkoutUrl']
            payment_link_id = data['data'].get('paymentLinkId', '')
            return checkout_url, payment_link_id
        logger.error(f'PayOS error: {data}')
        return None
    except Exception as exc:
        logger.error(f'PayOS request failed: {exc}')
        return None


def verify_webhook_signature(payload: dict, received_signature: str) -> bool:
    if not settings.payos_checksum_key:
        logger.warning('PayOS checksum key not configured; rejecting webhook')
        return False
    data = payload.get('data', {})
    sorted_pairs = '&'.join(
        f'{k}={"" if v is None else v}' for k, v in sorted(data.items())
    )
    expected = hmac.new(
        settings.payos_checksum_key.encode(),
        sorted_pairs.encode(),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, received_signature)


def get_payment_link_info(payment_link_id: str) -> dict | None:
    """Query PayOS for payment link status."""
    if not settings.payos_client_id or not settings.payos_api_key:
        logger.warning('PayOS credentials not configured')
        return None

    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(
                f'{PAYOS_API_URL}/{payment_link_id}',
                headers={
                    'x-client-id': settings.payos_client_id,
                    'x-api-key': settings.payos_api_key,
                },
            )
        data = resp.json()
        if data.get('code') == '00':
            return data.get('data', {})
        logger.warning('PayOS GET payment info error: %s', data)
        return None
    except Exception as exc:
        logger.error('PayOS GET payment info failed: %s', exc)
        return None
