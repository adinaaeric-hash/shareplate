from datetime import datetime

from app.analytics_utils import bucket_by_month, last_months, month_labels, percent


def test_last_months_crosses_the_year_boundary():
    months = last_months(6, datetime(2026, 2, 10))
    assert months == [(2025, 9), (2025, 10), (2025, 11), (2025, 12), (2026, 1), (2026, 2)]
    assert month_labels(months) == ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"]


def test_bucket_by_month_sums_and_ignores_old_or_missing_dates():
    months = last_months(3, datetime(2026, 12, 7))
    items = [(datetime(2026, 12, 1), 10), (datetime(2026, 12, 30), 5), (datetime(2026, 10, 2), 7),
             (datetime(2025, 1, 1), 99), (None, 4)]
    assert bucket_by_month(items, months) == [7, 0, 15]


def test_percent():
    assert percent(35, 50) == 70
    assert percent(0, 0) is None
