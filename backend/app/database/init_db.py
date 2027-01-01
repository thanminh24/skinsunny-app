from __future__ import annotations

from sqlalchemy import inspect, text

from app.core.db import create_all_tables, engine
from app.modules.admin import models as admin_models  # noqa: F401
from app.modules.ai_chat import models as ai_chat_models  # noqa: F401
from app.modules.auth import models as auth_models  # noqa: F401
from app.modules.billing import models as billing_models  # noqa: F401
from app.modules.captures import models as capture_models  # noqa: F401
from app.modules.feedback import models as feedback_models  # noqa: F401
from app.modules.notifications import models as notification_models  # noqa: F401
from app.modules.products import models as product_models  # noqa: F401
from app.modules.routines import models as routine_models  # noqa: F401
from app.modules.settings import models as settings_models  # noqa: F401
from app.modules.surveys import models as surveys_models  # noqa: F401
from app.modules.users import models as user_models  # noqa: F401


def init_db() -> None:
    create_all_tables()
    _ensure_user_skin_types_column()


def _ensure_user_skin_types_column() -> None:
    inspector = inspect(engine)
    if 'users' not in inspector.get_table_names():
        return
    columns = {column['name'] for column in inspector.get_columns('users')}
    if 'skin_types' in columns:
        return
    with engine.begin() as conn:
        conn.execute(
            text("ALTER TABLE users ADD COLUMN skin_types JSON DEFAULT '[]'")
        )


if __name__ == '__main__':
    init_db()
    print('Database schema created successfully.')
