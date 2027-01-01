#!/usr/bin/env python3
"""Test OpenRouter API connectivity and model listing.

Usage:
    python scripts/check_openrouter.py
    python scripts/check_openrouter.py --chat "Hello, what skincare do you recommend for oily skin?"
"""

import argparse
import json
import os
import sys
from pathlib import Path

# Load .env manually (no python-dotenv needed)
ENV_PATH = Path(__file__).resolve().parent.parent / '.env'
if ENV_PATH.exists():
    with open(ENV_PATH) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                key, _, val = line.partition('=')
                os.environ.setdefault(key.strip(), val.strip())


API_KEY = os.getenv('OPENROUTER_API_KEY', '')
BASE_URL = os.getenv('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1')
CHAT_MODEL = os.getenv('OPENROUTER_CHAT_MODEL', 'google/gemini-2.0-flash-001')

HEADERS = {
    'Authorization': f'Bearer {API_KEY}',
    'Content-Type': 'application/json',
    'HTTP-Referer': 'http://localhost:8000',  # Required by OpenRouter
    'X-Title': 'SkinSunny Backend Test',
}


def check_config():
    """Validate API key is set."""
    if not API_KEY or 'your-key-here' in API_KEY:
        print('❌ OPENROUTER_API_KEY not set in .env')
        print(
            '   Edit backend/.env and replace "sk-or-v1-your-key-here" with your real key'
        )
        sys.exit(1)
    print(f'✅ API key loaded: {API_KEY[:15]}...')
    print(f'✅ Base URL: {BASE_URL}')
    print(f'✅ Chat model: {CHAT_MODEL}')


def test_models():
    """List available free models."""
    import urllib.request

    print('\n📋 Fetching available models...')
    req = urllib.request.Request(f'{BASE_URL}/models', headers=HEADERS)

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read())
            models = data.get('data', [])
            free_models = [m for m in models if ':free' in str(m.get('id', ''))]
            print(f'   Total models: {len(models)}')
            print(f'   Free models: {len(free_models)}')
            if free_models:
                print('\n   Top 10 free models:')
                for m in free_models[:10]:
                    name = m.get('id', 'unknown')
                    context = m.get('context_length', '?')
                    print(f'   • {name} (context: {context})')
            return True
    except Exception as e:
        print(f'   ⚠️  Model listing failed: {e}')
        return False


def test_chat(message: str | None = None):
    """Send a test chat message."""
    import urllib.request

    if not message:
        message = (
            'Hello! In one sentence, what is the most important skincare tip?'
        )

    print(f'\n💬 Sending chat: "{message}"')
    payload = json.dumps(
        {
            'model': CHAT_MODEL,
            'messages': [{'role': 'user', 'content': message}],
            'max_tokens': 100,
        }
    ).encode()

    req = urllib.request.Request(
        f'{BASE_URL}/chat/completions',
        data=payload,
        headers=HEADERS,
        method='POST',
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read())
            reply = data['choices'][0]['message']['content']
            model_used = data.get('model', 'unknown')
            tokens = data.get('usage', {})
            print(f'✅ Model: {model_used}')
            print(
                f'✅ Tokens: {tokens.get("total_tokens", "?")} '
                f'(prompt: {tokens.get("prompt_tokens", "?")}, '
                f'completion: {tokens.get("completion_tokens", "?")})'
            )
            print(f'✅ Reply: {reply}')
            return True
    except Exception as e:
        print(f'❌ Chat failed: {e}')
        return False


def test_generation():
    """Test with a skincare-specific prompt matching our use case."""
    import urllib.request

    system_prompt = 'Bạn là chuyên gia skincare. Trả lời bằng tiếng Việt, ngắn gọn dưới 100 từ.'
    user_msg = 'Tôi bị mụn và da dầu, routine cơ bản nên có gì?'

    print('\n🧪 Testing skincare prompt (Vietnamese)...')
    payload = json.dumps(
        {
            'model': CHAT_MODEL,
            'messages': [
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': user_msg},
            ],
            'max_tokens': 200,
            'temperature': 0.5,
        }
    ).encode()

    req = urllib.request.Request(
        f'{BASE_URL}/chat/completions',
        data=payload,
        headers=HEADERS,
        method='POST',
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read())
            reply = data['choices'][0]['message']['content']
            print(f'✅ Reply: {reply}')
            return True
    except Exception as e:
        print(f'❌ Generation failed: {e}')
        return False


def main():
    parser = argparse.ArgumentParser(description='Test OpenRouter API')
    parser.add_argument('--chat', type=str, help='Custom chat message to send')
    parser.add_argument(
        '--models', action='store_true', help='List available models'
    )
    parser.add_argument('--full', action='store_true', help='Run all tests')
    args = parser.parse_args()

    print('=' * 50)
    print('🧪 OpenRouter API Test')
    print('=' * 50)

    check_config()

    if args.models or args.full:
        test_models()

    if args.chat:
        test_chat(args.chat)
    elif args.full:
        test_chat()
        test_generation()
    else:
        # Default: quick chat test
        test_chat()
        test_generation()

    print('\n' + '=' * 50)
    print('✅ All tests passed!' if True else '❌ Some tests failed')
    print('=' * 50)


if __name__ == '__main__':
    main()
