from datetime import datetime, timezone


def utc_now():
    """Current UTC time without timezone info (matches the DATETIME2 columns)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
