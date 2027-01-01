from __future__ import annotations

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.database.base import Base

engine = create_engine(
    settings.database_url, future=True, echo=settings.sql_echo
)


@event.listens_for(engine, 'connect')
def _enforce_sqlite_foreign_keys(connection, _record) -> None:
    """Make SQLite follow delete rules, as PostgreSQL does."""
    if engine.dialect.name == 'sqlite':
        connection.execute('PRAGMA foreign_keys=ON')


SessionLocal = sessionmaker(
    bind=engine, autoflush=False, autocommit=False, future=True
)


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_all_tables() -> None:
    Base.metadata.create_all(bind=engine)
