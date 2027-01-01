"""Saving one settings page or survey must not undo the other."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.database.init_db import init_db
from app.main import app
from tests.test_user_data_removal import make_user


@pytest.fixture
def client():
    init_db()
    return TestClient(app)


def test_email_and_notification_settings_are_kept_together(client):
    _, _, headers = make_user()
    for part in ({'pushEnabled': False}, {'promotions': True}):
        body = client.patch(
            '/api/v1/settings/preferences',
            headers=headers,
            json={'email_notification_settings': part},
        ).json()
    saved = body['email_notification_settings']
    assert saved['pushEnabled'] is False
    assert saved['promotions'] is True


def test_both_surveys_of_one_week_are_kept(client):
    _, _, headers = make_user()
    for answers in ({'satisfaction': 4}, {'satisfaction_score': 5}):
        body = client.post(
            '/api/v1/surveys', headers=headers, json={'answers': answers}
        ).json()
    assert body['answers'] == {'satisfaction': 4, 'satisfaction_score': 5}


@pytest.mark.parametrize(
    'bad', [{'age': 5}, {'age': -3}, {'full_name': ' '}, {'phone': 'abc'}]
)
def test_profile_refuses_bad_values(client, bad):
    _, _, headers = make_user()
    response = client.patch('/api/v1/users/me', headers=headers, json=bad)
    assert response.status_code == 422


def test_profile_accepts_an_empty_age(client):
    _, _, headers = make_user()
    response = client.patch(
        '/api/v1/users/me',
        headers=headers,
        json={'age': None, 'full_name': 'Linh'},
    )
    assert response.status_code == 200


def test_survey_ends_the_onboarding(client):
    _, _, headers = make_user()
    client.post('/api/v1/surveys', headers=headers, json={'answers': {}})
    me = client.get('/api/v1/users/me', headers=headers).json()
    assert me['onboarding_completed'] is True
