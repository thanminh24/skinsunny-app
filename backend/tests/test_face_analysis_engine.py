from datetime import datetime, timezone

from app.modules.captures.analysis_engine import (
    FaceAnalysisArtifacts,
    LocalFaceAnalyzer,
    build_analysis_payload,
)
from app.modules.captures.models import SkinCapture
from app.modules.users.models import User


def test_build_analysis_payload_returns_complete_scores(monkeypatch):
    def fake_analyze(self, capture, user):
        return FaceAnalysisArtifacts(
            model_version='ai-service-test',
            confidence_score=0.91,
            acne_score=82,
            wrinkle_score=88,
            pores_score=74,
            brightness_score=79,
            hydration_score=81,
            texture_score=76,
            dark_spots_score=84,
            detected_zones=[
                {'zone': 'forehead', 'score': 80, 'issue': 'balanced'},
                {'zone': 'left_cheek', 'score': 78, 'issue': 'balanced'},
                {'zone': 'right_cheek', 'score': 79, 'issue': 'balanced'},
                {'zone': 'nose', 'score': 75, 'issue': 'balanced'},
                {'zone': 'chin', 'score': 77, 'issue': 'balanced'},
            ],
            heatmap_url=None,
            notes=['AI service analysis completed'],
            acne_severity='Mụn nhẹ',
            acne_severity_confidence=0.8,
            face_condition_top1={'OILY SKIN': 0.4},
            acne_regions=[],
        )

    monkeypatch.setattr(LocalFaceAnalyzer, 'analyze', fake_analyze)

    user = User(
        id='u1',
        email='demo@example.com',
        full_name='Demo User',
        skin_type='oily',
        skin_concerns=['mụn', 'thâm'],
    )
    capture = SkinCapture(
        id='c1',
        user_id='u1',
        image_url='https://example.com/face.jpg',
        captured_at=datetime.now(timezone.utc),
        lighting_score=82,
        focus_score=88,
        angle_score=86,
    )
    payload = build_analysis_payload(capture, user)
    assert payload['model_version']
    assert 0 <= payload['confidence_score'] <= 1
    assert payload['overall_score'] > 0
    assert len(payload['detected_zones']) == 5
    assert 'điểm tổng' in payload['ai_summary'].lower()
    assert 'mức độ mụn' in payload['ai_summary'].lower()
