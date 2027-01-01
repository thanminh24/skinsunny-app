from __future__ import annotations

from io import BytesIO

from fastapi.testclient import TestClient

from app.database.init_db import init_db
from app.main import app
from app.seed import seed


def _auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        '/api/v1/auth/login',
        json={'email': 'demo@skinsunny.app', 'password': 'Password123!'},
    )
    assert response.status_code == 200
    token = response.json()['access_token']
    return {'Authorization': f'Bearer {token}'}


def test_demo_user_core_product_flow() -> None:
    init_db()
    seed()
    client = TestClient(app)
    headers = _auth_headers(client)

    endpoints = [
        '/api/v1/users/me',
        '/api/v1/settings/preferences',
        '/api/v1/dashboard/home',
        '/api/v1/captures',
        '/api/v1/routines',
        '/api/v1/products',
        '/api/v1/chat/sessions',
        '/api/v1/billing/subscriptions/current',
        '/api/v1/notifications',
    ]
    for endpoint in endpoints:
        response = client.get(endpoint, headers=headers)
        assert response.status_code == 200, response.text

    history_response = client.get('/api/v1/history/timeline', headers=headers)
    assert history_response.status_code == 200

    ocr_response = client.post(
        '/api/v1/products/scan-ocr',
        headers=headers,
        json={
            'raw_text': 'Water, Glycerin, Niacinamide, Panthenol',
            'scan_method': 'vlm_ocr',
        },
    )
    assert ocr_response.status_code == 200, ocr_response.text

    save_product_response = client.post(
        '/api/v1/products',
        headers=headers,
        json={
            'name': 'Manual Barrier Serum',
            'brand': 'SkinSunny',
            'ingredients_text': 'Water, Glycerin, Niacinamide',
            'scan_method': 'manual_scan_save',
        },
    )
    assert save_product_response.status_code == 200, save_product_response.text
    assert save_product_response.json()['name'] == 'Manual Barrier Serum'

    chat_response = client.post(
        '/api/v1/chat/sessions', headers=headers, json={'title': 'E2E test'}
    )
    assert chat_response.status_code == 200, chat_response.text
    session_id = chat_response.json()['id']

    message_response = client.post(
        f'/api/v1/chat/sessions/{session_id}/messages',
        headers=headers,
        json={'content': 'Routine nao phu hop?'},
    )
    assert message_response.status_code == 200, message_response.text


def test_product_library_is_scoped_per_user() -> None:
    init_db()
    seed()
    client = TestClient(app)

    user_a_login = client.post(
        '/api/v1/auth/login',
        json={'email': 'demo@skinsunny.app', 'password': 'Password123!'},
    )
    assert user_a_login.status_code == 200
    headers_a = {
        'Authorization': f'Bearer {user_a_login.json()["access_token"]}'
    }

    user_b_login = client.post(
        '/api/v1/auth/login',
        json={'email': 'trial@skinsunny.app', 'password': 'Password123!'},
    )
    assert user_b_login.status_code == 200
    headers_b = {
        'Authorization': f'Bearer {user_b_login.json()["access_token"]}'
    }

    save_a = client.post(
        '/api/v1/products',
        headers=headers_a,
        json={
            'name': 'User A Serum',
            'brand': 'SkinSunny',
            'barcode': '111222333',
            'scan_method': 'manual',
        },
    )
    assert save_a.status_code == 200, save_a.text
    product_a_id = save_a.json()['id']

    save_b = client.post(
        '/api/v1/products',
        headers=headers_b,
        json={
            'name': 'User B Cream',
            'brand': 'SkinSunny',
            'barcode': '444555666',
            'scan_method': 'manual',
        },
    )
    assert save_b.status_code == 200, save_b.text
    product_b_id = save_b.json()['id']

    library_a = client.get('/api/v1/products/library', headers=headers_a)
    library_b = client.get('/api/v1/products/library', headers=headers_b)
    assert library_a.status_code == 200
    assert library_b.status_code == 200
    assert product_a_id in {item['id'] for item in library_a.json()}
    assert product_b_id not in {item['id'] for item in library_a.json()}
    assert product_b_id in {item['id'] for item in library_b.json()}
    assert product_a_id not in {item['id'] for item in library_b.json()}

    assert (
        client.get(
            f'/api/v1/products/{product_a_id}', headers=headers_b
        ).status_code
        == 404
    )
    assert client.get('/api/v1/products', headers=headers_a).status_code == 200
    assert client.get('/api/v1/products').status_code == 401


def test_product_cross_user_authz_endpoints() -> None:
    init_db()
    seed()
    client = TestClient(app)

    login_a = client.post(
        '/api/v1/auth/login',
        json={'email': 'demo@skinsunny.app', 'password': 'Password123!'},
    )
    login_b = client.post(
        '/api/v1/auth/login',
        json={'email': 'trial@skinsunny.app', 'password': 'Password123!'},
    )
    headers_a = {'Authorization': f'Bearer {login_a.json()["access_token"]}'}
    headers_b = {'Authorization': f'Bearer {login_b.json()["access_token"]}'}

    save_a = client.post(
        '/api/v1/products',
        headers=headers_a,
        json={
            'name': 'Authz Serum',
            'brand': 'SkinSunny',
            'barcode': '777888999',
            'scan_method': 'manual',
        },
    )
    assert save_a.status_code == 200, save_a.text
    product_a_id = save_a.json()['id']
    assert 'owner_user_id' not in save_a.json()

    assert (
        client.post(
            f'/api/v1/products/{product_a_id}/favorite', headers=headers_b
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f'/api/v1/products/{product_a_id}/favorite', headers=headers_b
        ).status_code
        == 404
    )
    assert (
        client.get(
            f'/api/v1/products/{product_a_id}/conflicts', headers=headers_b
        ).status_code
        == 404
    )
    assert (
        client.get(f'/api/v1/products/{product_a_id}/conflicts').status_code
        == 401
    )

    chat_response = client.post(
        '/api/v1/chat/sessions',
        headers=headers_b,
        json={
            'title': 'Cross-user product context',
            'context_product_id': product_a_id,
        },
    )
    assert chat_response.status_code == 404, chat_response.text


def test_capture_upload_rejects_unreadable_image_for_analysis() -> None:
    init_db()
    seed()
    client = TestClient(app)
    headers = _auth_headers(client)

    upload_response = client.post(
        '/api/v1/captures/upload',
        headers=headers,
        files={
            'file': (
                'face.jpg',
                BytesIO(b'\xff\xd8\xff\xe0' + b'\x00' * 16),
                'image/jpeg',
            )
        },
        data={'lighting_score': '82', 'focus_score': '84', 'angle_score': '80'},
    )
    assert upload_response.status_code == 422, upload_response.text
    detail = upload_response.json()['detail']
    assert detail['quality_rejected'] is True
    assert detail['message']

    list_response = client.get('/api/v1/captures', headers=headers)
    assert list_response.status_code == 200
    assert all(
        item.get('quality_rejected') is not True
        for item in list_response.json()
    )
