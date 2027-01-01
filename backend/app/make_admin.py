"""Gives a registered user admin access: python -m app.make_admin EMAIL."""

from __future__ import annotations

import argparse

from sqlalchemy.orm import Session

import app.database.init_db  # noqa: F401
from app.core.db import SessionLocal
from app.modules.users.service import get_user_by_email


def make_admin(db: Session, email: str) -> None:
    """Gives the user with this address admin access.

    Args:
        db: The open database session.
        email: The address of a registered user with a checked address.

    Raises:
        ValueError: If no such user exists or the address is not checked.
    """
    user = get_user_by_email(db, email)
    if user is None:
        raise ValueError(f'No user is registered as {email}')
    if not user.is_email_verified:
        raise ValueError(f'{email} has not been verified yet')
    user.is_admin = True
    db.commit()


def main() -> None:
    """Reads the address from the command line and grants access."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('email')
    email = parser.parse_args().email
    with SessionLocal() as db:
        make_admin(db, email)
    print(f'{email} is now an admin')


if __name__ == '__main__':
    main()
