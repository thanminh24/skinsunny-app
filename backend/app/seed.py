from __future__ import annotations

import csv
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.db import SessionLocal
from app.core.security import hash_password
from app.modules.ai_chat.models import AIChatMessage, AIChatSession
from app.modules.auth.models import AuthAccount
from app.modules.billing.models import Subscription
from app.modules.billing.service import TRIAL_DAYS
from app.modules.captures.models import SkinAnalysis, SkinCapture, SkinMetricHistory
from app.modules.notifications.models import NotificationLog
from app.modules.notifications.service import create_notification
from app.modules.products.models import Product, ProductScanLog, UserProductFavorite
from app.modules.routines.models import ConditionRoutineStep, SkinCondition
from app.modules.routines.service import create_routine
from app.modules.settings.models import UserPreference
from app.modules.users.models import User


DEMO_EMAIL = 'demo@skinsunny.app'
LEGACY_DEMO_EMAIL = 'demo@skinsunny.local'
DEMO_PASSWORD = 'Password123!'
TRIAL_DEMO_EMAIL = 'trial@skinsunny.app'
TRIAL_DEMO_PASSWORD = 'Password123!'
CONDITION_ROUTINE_CSV = Path(__file__).resolve().parents[1] / 'data' / 'skinsunny_condition_routine_steps_detailed.csv'


def _json_list(value: str | None) -> list:
    if not value:
        return []
    try:
        parsed = json.loads(value)
        return parsed if isinstance(parsed, list) else []
    except json.JSONDecodeError:
        return []


def _bool(value: str | None) -> bool:
    return str(value or '').strip().lower() in {'true', '1', 'yes', 'y'}


def seed_condition_routine_kb(db: Session) -> None:
    if not CONDITION_ROUTINE_CSV.exists():
        return

    with CONDITION_ROUTINE_CSV.open('r', encoding='utf-8-sig', newline='') as handle:
        rows = list(csv.DictReader(handle))

    existing_conditions = {
        condition.condition_code: condition
        for condition in db.query(SkinCondition).all()
    }
    for row in rows:
        condition_code = (row.get('condition_code') or '').strip()
        if not condition_code:
            continue
        condition = existing_conditions.get(condition_code)
        if not condition:
            condition = SkinCondition(condition_code=condition_code)
            db.add(condition)
            existing_conditions[condition_code] = condition
        condition.condition_en = (row.get('condition_en') or condition_code).strip()
        condition.condition_vi = (row.get('condition_vi') or condition_code).strip()
        condition.routine_version = (row.get('routine_version') or 'v1').strip()
        condition.locale = (row.get('locale') or 'vi-VN').strip()
        condition.source_refs = _json_list(row.get('source_refs_json'))
    db.commit()

    csv_step_keys: set[tuple[str, str, str, str, int]] = set()
    csv_scopes: set[tuple[str, str, str]] = set()
    for row in rows:
        condition_code = (row.get('condition_code') or '').strip()
        routine_version = (row.get('routine_version') or 'v1').strip()
        locale = (row.get('locale') or 'vi-VN').strip()
        session = (row.get('session') or '').strip()
        step_order = int(row.get('step_order') or 0)
        csv_step_keys.add((condition_code, routine_version, locale, session, step_order))
        csv_scopes.add((condition_code, routine_version, locale))

    existing_steps = {
        (step.condition_code, step.routine_version, step.locale, step.session, step.step_order): step
        for step in db.query(ConditionRoutineStep).all()
    }

    for step_key, step in list(existing_steps.items()):
        scope = step_key[:3]
        if scope in csv_scopes and step_key not in csv_step_keys:
            db.delete(step)
            existing_steps.pop(step_key, None)

    for row in rows:
        condition_code = (row.get('condition_code') or '').strip()
        if not condition_code:
            continue
        routine_version = (row.get('routine_version') or 'v1').strip()
        locale = (row.get('locale') or 'vi-VN').strip()
        session = (row.get('session') or '').strip()
        step_order = int(row.get('step_order') or 0)
        step_key = (condition_code, routine_version, locale, session, step_order)
        source_refs = _json_list(row.get('source_refs_json'))

        step = existing_steps.get(step_key)
        if not step:
            step = ConditionRoutineStep(
                condition_code=condition_code,
                routine_version=routine_version,
                locale=locale,
                session=session,
                step_order=step_order,
            )
            db.add(step)
            existing_steps[step_key] = step
        step.session_vi = (row.get('session_vi') or '').strip() or None
        step.step_category = (row.get('step_category') or '').strip()
        step.step_name = (row.get('step_name') or '').strip()
        step.product_form = (row.get('product_form') or '').strip() or None
        step.active_ingredients = _json_list(row.get('active_ingredients_json'))
        step.concentration_summary = (row.get('concentration_summary') or '').strip() or None
        step.dose_amount = (row.get('dose_amount') or '').strip() or None
        step.application_area = (row.get('application_area') or '').strip() or None
        step.how_to_apply = (row.get('how_to_apply') or '').strip() or None
        step.frequency = (row.get('frequency') or '').strip() or None
        step.wait_time = (row.get('wait_time') or '').strip() or None
        step.avoid_or_do_not_mix = (row.get('avoid_or_do_not_mix') or '').strip() or None
        step.notes = (row.get('notes') or '').strip() or None
        step.expected_timeline = (row.get('expected_timeline') or '').strip() or None
        step.is_prescription_only = _bool(row.get('is_prescription_only'))
        step.source_refs = source_refs
    db.commit()


def seed() -> None:
    db: Session = SessionLocal()
    try:
        seed_condition_routine_kb(db)

        demo_user = db.query(User).filter(User.email == DEMO_EMAIL).first()
        legacy_demo_user = db.query(User).filter(User.email == LEGACY_DEMO_EMAIL).first()
        if not demo_user and legacy_demo_user:
            legacy_demo_user.email = DEMO_EMAIL
            legacy_auth = (
                db.query(AuthAccount)
                .filter(AuthAccount.provider == 'email', AuthAccount.provider_user_id == LEGACY_DEMO_EMAIL)
                .first()
            )
            if legacy_auth:
                legacy_auth.provider_user_id = DEMO_EMAIL
            db.commit()
            demo_user = legacy_demo_user

        # Ensure existing demo user has admin role
        if demo_user and demo_user.plan_type != 'admin':
            demo_user.plan_type = 'admin'
            demo_user.is_admin = True
            demo_user.plan_expires_at = None
            demo_user.plan_days_remaining = 99999
            db.add(demo_user)
            db.commit()

        if not demo_user:
            demo_user = User(
                full_name='SkinSunny Demo',
                display_name='Sunny',
                email=DEMO_EMAIL,
                skin_type='combination',
                skin_concerns=['mụn', 'thâm'],
                plan_type='admin',
                plan_started_at=datetime.now(timezone.utc),
                plan_expires_at=None,
                plan_days_remaining=99999,
                is_email_verified=True,
                is_admin=True,
                onboarding_completed=True,
            )
            db.add(demo_user)
            db.flush()
            db.add(
                AuthAccount(
                    user_id=demo_user.id,
                    provider='email',
                    provider_user_id=DEMO_EMAIL,
                    password_hash=hash_password(DEMO_PASSWORD),
                    is_primary=True,
                )
            )
            db.add(UserPreference(user_id=demo_user.id))
            db.commit()
            db.refresh(demo_user)

        if db.query(Subscription).filter(Subscription.user_id == demo_user.id).count() == 0:
            now = datetime.now(timezone.utc)
            sub = Subscription(
                user_id=demo_user.id,
                plan_type='trial',
                price_vnd=0,
                billing_cycle='1month',
                status='trial',
                started_at=now,
                expires_at=now + timedelta(days=TRIAL_DAYS),
                auto_renew=False,
                payment_method='manual-local',
            )
            db.add(sub)
            db.commit()
            db.refresh(sub)

        if db.query(Subscription).filter(Subscription.user_id == demo_user.id).count() > 0:
            from app.modules.routines.models import Routine
            if db.query(Routine).filter(Routine.user_id == demo_user.id).count() == 0:
                create_routine(
                    db,
                    demo_user,
                    {
                        'name': 'Morning Routine',
                        'routine_type': 'morning',
                        'skin_type_target': demo_user.skin_type,
                        'is_ai_generated': True,
                        'steps': [
                            {'step_order': 1, 'step_name': 'Cleanser', 'step_category': 'cleanse', 'duration_seconds': 60, 'icon_name': 'cleanser'},
                            {'step_order': 2, 'step_name': 'Bright Serum', 'step_category': 'treat', 'duration_seconds': 45, 'icon_name': 'serum'},
                            {'step_order': 3, 'step_name': 'Sunscreen', 'step_category': 'protect', 'duration_seconds': 30, 'icon_name': 'sunscreen'},
                        ],
                    },
                )

        if db.query(ProductScanLog).filter(ProductScanLog.user_id == demo_user.id).count() == 0:
            product = db.query(Product).filter(Product.owner_user_id == demo_user.id).first()
            if product:
                db.add(ProductScanLog(user_id=demo_user.id, product_id=product.id, barcode=product.barcode, query_text=product.name, scan_method='barcode'))
                db.add(UserProductFavorite(user_id=demo_user.id, product_id=product.id))
                db.commit()

        if db.query(AIChatSession).filter(AIChatSession.user_id == demo_user.id).count() == 0:
            session = AIChatSession(
                user_id=demo_user.id,
                title='Demo chat',
                session_type='general',
                last_message_at=datetime.now(timezone.utc),
            )
            db.add(session)
            db.flush()
            db.add_all([
                AIChatMessage(session_id=session.id, role='user', content='Da mình dễ lên mụn và thâm, nên ưu tiên gì?', message_type='text', attachments=[], metadata_json={}),
                AIChatMessage(session_id=session.id, role='assistant', content='Ưu tiên routine tối giản, theo dõi chỉ số mụn và chống nắng đều đặn.', message_type='text', attachments=[], metadata_json={'suggested_questions': ['Routine nào phù hợp?']}),
            ])
            db.commit()

        demo_capture_ids = [
            capture_id
            for (capture_id,) in db.query(SkinCapture.id)
            .filter(
                SkinCapture.user_id == demo_user.id,
                SkinCapture.image_url.like('https://example.com/demo-capture%'),
            )
            .all()
        ]
        if demo_capture_ids:
            analysis_ids = [
                analysis_id
                for (analysis_id,) in db.query(SkinAnalysis.id)
                .filter(SkinAnalysis.capture_id.in_(demo_capture_ids))
                .all()
            ]
            if analysis_ids:
                db.query(SkinMetricHistory).filter(SkinMetricHistory.analysis_id.in_(analysis_ids)).delete(synchronize_session=False)
                db.query(SkinAnalysis).filter(SkinAnalysis.id.in_(analysis_ids)).delete(synchronize_session=False)
            db.query(SkinCapture).filter(SkinCapture.id.in_(demo_capture_ids)).delete(synchronize_session=False)
            db.commit()

        if db.query(NotificationLog).filter_by(user_id=demo_user.id).count() == 0:
            create_notification(
                db,
                demo_user.id,
                title='Welcome to SkinSunny Backend',
                message='Seed data đã sẵn sàng. Bạn có thể đăng nhập bằng tài khoản demo.',
                notification_type='system',
                action_url='/settings',
            )
            db.commit()
        # Seed trial demo account (unlimited trial, no admin)
        trial_user = db.query(User).filter(User.email == TRIAL_DEMO_EMAIL).first()
        if trial_user and trial_user.plan_type != 'trial':
            trial_user.plan_type = 'trial'
            trial_user.plan_expires_at = None
            trial_user.plan_days_remaining = 99999
            db.add(trial_user)
            db.commit()

        if not trial_user:
            trial_user = User(
                full_name='SkinSunny Trial',
                display_name='Trial',
                email=TRIAL_DEMO_EMAIL,
                skin_type='combination',
                skin_concerns=['mụn', 'thâm'],
                plan_type='trial',
                plan_started_at=datetime.now(timezone.utc),
                plan_expires_at=None,
                plan_days_remaining=99999,
                is_email_verified=True,
                is_admin=False,
                onboarding_completed=True,
            )
            db.add(trial_user)
            db.flush()
            db.add(
                AuthAccount(
                    user_id=trial_user.id,
                    provider='email',
                    provider_user_id=TRIAL_DEMO_EMAIL,
                    password_hash=hash_password(TRIAL_DEMO_PASSWORD),
                    is_primary=True,
                )
            )
            db.add(UserPreference(user_id=trial_user.id))
            db.commit()

        print(f'Seed complete. Demo account email: {DEMO_EMAIL}')
    finally:
        db.close()


if __name__ == '__main__':
    seed()
