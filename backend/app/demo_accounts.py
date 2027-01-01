"""Creates the two demo logins for local use, never in production."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.modules.ai_chat.models import AIChatMessage, AIChatSession
from app.modules.auth.models import AuthAccount
from app.modules.billing.models import Subscription
from app.modules.billing.service import TRIAL_DAYS
from app.modules.notifications.models import NotificationLog
from app.modules.notifications.service import create_notification
from app.modules.routines.models import Routine
from app.modules.routines.service import create_routine
from app.modules.settings.models import UserPreference
from app.modules.users.models import User

ADMIN_EMAIL = 'demo@skinsunny.app'
TRIAL_EMAIL = 'trial@skinsunny.app'
UNLIMITED_DAYS = 99999
ROUTINE_STEPS = (
    ('Cleanser', 'cleanse', 60, 'cleanser'),
    ('Bright Serum', 'treat', 45, 'serum'),
    ('Sunscreen', 'protect', 30, 'sunscreen'),
)
DEMO_QUESTION = 'Da mình dễ lên mụn và thâm, nên ưu tiên gì?'
DEMO_ANSWER = (
    'Ưu tiên routine tối giản, theo dõi chỉ số mụn và chống nắng đều đặn.'
)


def create_demo_accounts(db: Session, password: str) -> None:
    """Creates the demo admin and the demo trial user if they are missing.

    Args:
        db: The open database session.
        password: The password for both logins.
    """
    admin = _find_or_create_user(db, ADMIN_EMAIL, password)
    _set_plan(admin, 'admin')
    admin.is_admin = True
    trial_user = _find_or_create_user(db, TRIAL_EMAIL, password)
    _set_plan(trial_user, 'trial')
    db.commit()
    _add_subscription(db, admin)
    _add_routine(db, admin)
    _add_chat(db, admin)
    _add_notification(db, admin)


def _find_or_create_user(db: Session, email: str, password: str) -> User:
    """Returns the user with this address, creating the login if needed."""
    user = db.query(User).filter(User.email == email).first()
    if user:
        return user
    user = User(
        full_name='SkinSunny Demo',
        display_name='Sunny',
        email=email,
        skin_type='combination',
        skin_concerns=['mụn', 'thâm'],
        plan_started_at=datetime.now(timezone.utc),
        is_email_verified=True,
        onboarding_completed=True,
    )
    db.add(user)
    db.flush()
    login = AuthAccount(
        user_id=user.id,
        provider='email',
        provider_user_id=email,
        password_hash=hash_password(password),
        is_primary=True,
    )
    db.add_all([login, UserPreference(user_id=user.id)])
    return user


def _set_plan(user: User, plan_type: str) -> None:
    """Gives the user a plan that does not run out."""
    user.plan_type = plan_type
    user.plan_expires_at = None
    user.plan_days_remaining = UNLIMITED_DAYS


def _has_any(db: Session, model: type, user: User) -> bool:
    """Returns whether the user already owns a row of this kind."""
    return db.query(model).filter(model.user_id == user.id).first() is not None


def _add_subscription(db: Session, user: User) -> None:
    """Adds a free trial subscription once."""
    if _has_any(db, Subscription, user):
        return
    now = datetime.now(timezone.utc)
    db.add(
        Subscription(
            user_id=user.id,
            plan_type='trial',
            price_vnd=0,
            billing_cycle='1month',
            status='trial',
            started_at=now,
            expires_at=now + timedelta(days=TRIAL_DAYS),
            auto_renew=False,
            payment_method='manual-local',
        )
    )
    db.commit()


def _add_routine(db: Session, user: User) -> None:
    """Adds a three-step morning routine once."""
    if _has_any(db, Routine, user):
        return
    steps = [
        {
            'step_order': order,
            'step_name': name,
            'step_category': category,
            'duration_seconds': seconds,
            'icon_name': icon,
        }
        for order, (name, category, seconds, icon) in enumerate(
            ROUTINE_STEPS, start=1
        )
    ]
    routine = {
        'name': 'Morning Routine',
        'routine_type': 'morning',
        'skin_type_target': user.skin_type,
        'is_ai_generated': True,
        'steps': steps,
    }
    create_routine(db, user, routine)


def _add_chat(db: Session, user: User) -> None:
    """Adds one short example chat once."""
    if _has_any(db, AIChatSession, user):
        return
    session = AIChatSession(
        user_id=user.id,
        title='Demo chat',
        session_type='general',
        last_message_at=datetime.now(timezone.utc),
    )
    db.add(session)
    db.flush()
    for role, content in (('user', DEMO_QUESTION), ('assistant', DEMO_ANSWER)):
        message = AIChatMessage(
            session_id=session.id,
            role=role,
            content=content,
            message_type='text',
            attachments=[],
            metadata_json={},
        )
        db.add(message)
    db.commit()


def _add_notification(db: Session, user: User) -> None:
    """Adds one welcome notification once."""
    if _has_any(db, NotificationLog, user):
        return
    create_notification(
        db,
        user.id,
        title='Welcome to SkinSunny Backend',
        message='Seed data đã sẵn sàng.',
        notification_type='system',
        action_url='/settings',
    )
    db.commit()
