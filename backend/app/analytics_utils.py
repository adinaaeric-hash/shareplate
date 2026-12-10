"""Small date helpers for the dashboard charts. Standard library only."""
from datetime import datetime

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def last_months(count, today=None):
    """The last `count` calendar months as (year, month) pairs, oldest first, ending with this month."""
    today = today or datetime.utcnow()
    year, month = today.year, today.month
    months = []
    for _ in range(count):
        months.append((year, month))
        month -= 1
        if month == 0:
            month, year = 12, year - 1
    return list(reversed(months))


def month_labels(months):
    return [MONTH_NAMES[m - 1] for _, m in months]


def bucket_by_month(items, months):
    """items: iterable of (datetime, amount). Returns one total per month in `months`; others are ignored."""
    index = {key: i for i, key in enumerate(months)}
    totals = [0] * len(months)
    for when, amount in items:
        if when is None:
            continue
        i = index.get((when.year, when.month))
        if i is not None:
            totals[i] += amount
    return totals


def percent(part, whole):
    """Whole-number percentage, or None when there is nothing to divide by."""
    return None if not whole else round(100 * part / whole)
