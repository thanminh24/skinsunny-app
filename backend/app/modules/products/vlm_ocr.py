from __future__ import annotations

import base64
import ipaddress
import json
import mimetypes
import re
import socket
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import settings
from app.core.llm_client import chat as llm_chat


def _openrouter_model_id(model: str | None) -> str | None:
    if not model:
        return None
    normalized = model.strip()
    if '/' in normalized:
        return normalized
    if normalized.startswith('gemini-'):
        return f'google/{normalized}'
    return normalized


@dataclass
class OCRIngredient:
    name: str
    dosage: str | None = None


PRODUCT_CATEGORIES = [
    'Làm sạch',
    'Dưỡng ẩm',
    'Treatment',
    'Kem chống nắng',
    'Toner',
]


def _parse_bool(value: Any, default: bool = True) -> bool:
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        return value.strip().lower() in {'true', '1', 'yes'}
    return default


@dataclass
class VLMOCRResult:
    brand: str | None
    product_name: str | None
    drug_form: str | None
    category: str | None
    is_dermatology_relevant: bool
    inci_text: str | None
    ingredients: list[OCRIngredient]
    raw_response: dict[str, Any]
    provider: str


class VLMIngredientExtractor:
    """Ingredient OCR via VLM.

    Supported modes:
    - openrouter/gemini: OpenRouter multimodal API
    - mock: local text fallback for tests/dev
    """

    def extract(
        self,
        image_url: str | None = None,
        raw_text: str | None = None,
        image_bytes: bytes | None = None,
        mime_type: str | None = None,
    ) -> VLMOCRResult:
        provider = (settings.vlm_ocr_provider or 'mock').lower().strip()

        if provider == 'mock':
            parsed = self._parse_text(raw_text or '')
            return VLMOCRResult(
                brand=None,
                product_name=None,
                drug_form=None,
                category=None,
                is_dermatology_relevant=True,
                inci_text=raw_text,
                ingredients=parsed,
                raw_response={'mode': 'mock'},
                provider='mock',
            )

        if provider in {'gemini', 'openrouter'}:
            if not settings.openrouter_enabled:
                raise RuntimeError(
                    'OpenRouter is required for VLM OCR. Set OPENROUTER_ENABLED=true'
                )
            if not image_url and not raw_text and not image_bytes:
                raise RuntimeError(
                    'Either image_url, raw_text, or image_bytes must be provided'
                )
            return self._extract_openrouter(
                image_url=image_url,
                raw_text=raw_text,
                image_bytes=image_bytes,
                mime_type=mime_type,
            )

        raise RuntimeError(
            f'Unsupported VLM OCR provider: {settings.vlm_ocr_provider}'
        )

    def _extract_openrouter(
        self,
        image_url: str | None,
        raw_text: str | None,
        image_bytes: bytes | None = None,
        mime_type: str | None = None,
    ) -> VLMOCRResult:
        category_list = ', '.join(f'"{c}"' for c in PRODUCT_CATEGORIES)
        prompt = (
            'You are a pharmaceutical/cosmetic product label reader specializing in Vietnamese drug and skincare labels. '
            'Extract information from the label image. Do your best even if the image is blurry or partially obscured — '
            'extract whatever text is legible. '
            'Return ONLY a JSON object with these exact keys:\n'
            '- brand: the brand/manufacturer name (string or null)\n'
            '- product_name: the product name without brand (string or null)\n'
            '- drug_form: the dosage form/type such as "Thuốc mỡ tra mắt", "Viên nén", "Dung dịch nhỏ mắt", '
            '"Kem bôi da", "Thuốc tiêm", "Viên uống", "Gel bôi", "Siro uống", "Thuốc nhỏ mũi" etc. '
            'Read it exactly as printed on the label. (string or null)\n'
            f'- category: classify into EXACTLY ONE of: {category_list}. '
            'Use "Làm sạch" for cleansers/face washes/soaps. '
            'Use "Dưỡng ẩm" for moisturizers/creams/lotions/ointments. '
            'Use "Treatment" for serums/essences/ampoules/spot treatments/actives. '
            'Use "Kem chống nắng" for sunscreens/SPF products. '
            'Use "Toner" for toners/mists/essences with watery texture. '
            'Return null if does not fit any category.\n'
            '- is_dermatology_relevant: boolean. Set true if the product is: '
            '(1) any topical skin product applied to the skin surface (cream, gel, lotion, ointment, solution for skin), '
            '(2) skincare/cosmetic product, '
            '(3) systemic medication commonly used alongside dermatology treatment: antibiotics (doxycycline, minocycline, azithromycin, erythromycin, tetracycline etc.), '
            'antifungals (fluconazole, itraconazole), retinoids (isotretinoin/Accutane), corticosteroids (oral), '
            'liver support/hepatoprotective drugs (silymarin, TUDCA, NAC — used during isotretinoin therapy), '
            'zinc supplements, spironolactone, metformin (used for hormonal acne). '
            'Set false for drugs with NO connection to skin/dermatology: cardiovascular drugs, diabetes-only drugs, '
            'respiratory drugs, neurological drugs, psychiatric drugs, anticoagulants, chemotherapy, etc.\n'
            '- inci_text: the full raw ingredient/composition list text as printed on the label (string or null)\n'
            '- ingredients: array of objects with "name" (string) and "dosage" (exact amount as printed: '
            '"10mg/g", "1%", "500mg", "0.1mg/mL", or null if not specified). '
            'Extract ALL ingredients. If an ingredient has no dosage listed, set dosage to null.\n'
            'Rules: No markdown fences, no commentary, only the JSON object. '
            'If this is not a medicine or pharmaceutical/cosmetic label at all, set is_dermatology_relevant to false and leave other fields null.'
        )

        content: list[dict[str, Any]] = [{'type': 'text', 'text': prompt}]

        if image_url:
            mime_type, image_bytes = self._download_image_bytes(image_url)

        if image_bytes:
            if len(image_bytes) == 0:
                raise RuntimeError(
                    'Uploaded image file is empty — please select a valid photo'
                )
            resolved_mime_type = mime_type or 'image/jpeg'
            if not resolved_mime_type.startswith('image/'):
                raise RuntimeError(
                    f'Uploaded file does not appear to be an image: {resolved_mime_type}'
                )
            image_b64 = base64.b64encode(image_bytes).decode('ascii')
            content.append(
                {
                    'type': 'image_url',
                    'image_url': {
                        'url': f'data:{resolved_mime_type};base64,{image_b64}'
                    },
                }
            )
        elif raw_text:
            content.append(
                {
                    'type': 'text',
                    'text': f'Ingredient list text from label: {raw_text}',
                }
            )
        else:
            raise RuntimeError(
                'An image or ingredient text is required for OCR — no input was provided'
            )

        raw = llm_chat(
            messages=[{'role': 'user', 'content': content}],
            model=_openrouter_model_id(settings.vlm_ocr_model),
            temperature=0.0,
            max_tokens=2000,
            response_format={'type': 'json_object'},
        )
        parsed = self._extract_json_from_text(raw)
        if not isinstance(parsed, dict):
            parsed = {}
        raw_ingredients = parsed.get('ingredients') or []
        ingredients = self._normalize_ingredients(
            raw_ingredients, parsed.get('inci_text') or raw_text or ''
        )
        raw_category = parsed.get('category')
        category = raw_category if raw_category in PRODUCT_CATEGORIES else None
        is_dermatology_relevant = _parse_bool(
            parsed.get('is_dermatology_relevant'), default=True
        )
        return VLMOCRResult(
            brand=parsed.get('brand'),
            product_name=parsed.get('product_name'),
            drug_form=parsed.get('drug_form'),
            category=category,
            is_dermatology_relevant=is_dermatology_relevant,
            inci_text=parsed.get('inci_text') or raw_text,
            ingredients=ingredients,
            raw_response={'raw': raw},
            provider='openrouter',
        )

    def _normalize_ingredients(
        self, raw: list[Any], fallback_text: str
    ) -> list[OCRIngredient]:
        """Accept either list[str] or list[{name, dosage}] from VLM."""
        if not raw:
            return self._parse_text(fallback_text)
        result: list[OCRIngredient] = []
        seen: set[str] = set()
        for item in raw:
            if isinstance(item, str):
                name = item.strip(' .:-')
                dosage = None
            elif isinstance(item, dict):
                name = (item.get('name') or '').strip(' .:-')
                dosage = item.get('dosage') or None
                if dosage:
                    dosage = str(dosage).strip()
            else:
                continue
            if not name:
                continue
            key = name.lower()
            if key in seen:
                continue
            seen.add(key)
            result.append(OCRIngredient(name=name, dosage=dosage))
        return result

    def _extract_json_from_text(self, text: str) -> dict[str, Any]:
        joined = text.strip()
        try:
            return json.loads(joined)
        except json.JSONDecodeError:
            match = re.search(r'\{.*\}', joined, re.DOTALL)
            if not match:
                raise RuntimeError(
                    f'VLM did not return valid JSON: {joined[:500]}'
                )
            return json.loads(match.group(0))

    def _download_image_bytes(self, image_url: str) -> tuple[str, bytes]:
        if _is_private_host(image_url):
            raise RuntimeError(
                'Remote image URL resolves to a private/restricted address'
            )

        with httpx.Client(
            timeout=15.0, follow_redirects=True, max_redirects=OCR_MAX_REDIRECTS
        ) as client:
            with client.stream('GET', image_url) as response:
                response.raise_for_status()
                content_type = (
                    (response.headers.get('content-type') or '')
                    .split(';')[0]
                    .strip()
                    .lower()
                )
                chunks: list[bytes] = []
                total = 0
                for chunk in response.iter_bytes(chunk_size=65536):
                    total += len(chunk)
                    if total > OCR_MAX_REMOTE_BYTES:
                        raise RuntimeError(
                            f'Remote image exceeds {OCR_MAX_REMOTE_BYTES // (1024 * 1024)}MB limit'
                        )
                    chunks.append(chunk)
                data = b''.join(chunks)

        mime_type = (
            content_type or mimetypes.guess_type(image_url)[0] or 'image/jpeg'
        )
        if not mime_type.startswith('image/'):
            raise RuntimeError(
                f'URL does not appear to be an image: {mime_type}'
            )
        return mime_type, data

    def _parse_text(self, text: str) -> list[OCRIngredient]:
        normalized = re.sub(r'\s+', ' ', text or '').strip()
        if not normalized:
            return []
        normalized = normalized.replace(';', ',')
        parts = [p.strip(' .:-') for p in normalized.split(',')]
        seen: set[str] = set()
        out: list[OCRIngredient] = []
        for part in parts:
            if not part:
                continue
            if re.fullmatch(r'[\d\s.,]+%?', part):
                continue
            key = part.lower()
            if key in seen:
                continue
            seen.add(key)
            out.append(OCRIngredient(name=part, dosage=None))
        return out


OCR_MAX_REMOTE_BYTES = 10 * 1024 * 1024  # 10MB cap for remote image downloads
OCR_MAX_REDIRECTS = 3


def _is_private_host(url: str) -> bool:
    """Reject private, loopback, and link-local hosts to prevent SSRF."""
    try:
        hostname = urlparse(url).hostname
        if not hostname:
            return True
        # Resolve hostname to IP addresses
        addrs = socket.getaddrinfo(hostname, None)
        for _, _, _, _, sockaddr in addrs:
            ip_str = sockaddr[0]
            ip = ipaddress.ip_address(ip_str)
            if (
                ip.is_private
                or ip.is_loopback
                or ip.is_link_local
                or ip.is_multicast
            ):
                return True
        return False
    except Exception:
        return True
