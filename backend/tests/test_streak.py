"""The streak counts every day in a row."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.modules.dashboard.service import count_streak


@pytest.mark.parametrize(
    ('days_ago', 'expected'),
    [
        ([0], 1),
        ([0, 1, 2, 3], 4),
        ([1, 2], 2),
        ([0, 2], 1),
        ([2, 3], 0),
        ([], 0),
    ],
)
def test_streak(days_ago, expected):
    now = datetime.now(timezone.utc)
    days = {(now - timedelta(days=d)).date() for d in days_ago}
    assert count_streak(days, now.date()) == expected
