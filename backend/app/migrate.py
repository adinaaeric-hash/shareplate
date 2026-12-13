"""Bring an existing database up to date (safe to run more than once).

    python -m app.migrate

It creates tables that are missing (such as Reviews) and adds columns that older databases lack.
It works on SQL Server, PostgreSQL (Neon) and SQLite. The website also runs it by itself the first time it is used.
"""
import logging
import time

from sqlalchemy import inspect, text

import app.models  # noqa: F401
from app.database import Base, engine

logger = logging.getLogger("shareplate")

NEW_USER_COLUMNS = {"address": "NVARCHAR(250)", "bio": "NVARCHAR(500)", "opening_hours": "NVARCHAR(100)",
                    "website": "NVARCHAR(150)", "image_url": "NVARCHAR(300)", "avatar_url": "NVARCHAR(300)",
                    "avatar_image": "BINARY", "cover_image": "BINARY"}

NEW_LISTING_COLUMNS = {"image_url": "NVARCHAR(300)", "image_data": "BINARY",
                       "halal": "BOOL", "vegetarian": "BOOL", "needs_refrigeration": "BOOL",
                       "allergens": "NVARCHAR(100)", "packaging": "NVARCHAR(30)",
                       "ingredients": "NVARCHAR(300)"}

NEW_PICKUP_COLUMNS = {"pickup_code": "NVARCHAR(6)", "code_attempts": "INT"}


def _sql_type(sql_type):
    """Spell a column type the way the current database wants it."""
    name = engine.dialect.name
    if sql_type == "BINARY":
        return "BLOB" if name == "sqlite" else ("BYTEA" if name == "postgresql" else "VARBINARY(MAX)")
    if sql_type == "BOOL":
        return "BIT" if name == "mssql" else "BOOLEAN"
    if sql_type.startswith("NVARCHAR") and name != "mssql":
        return sql_type.replace("NVARCHAR", "VARCHAR", 1)
    return sql_type


def _add_missing(table, wanted):
    existing = {c["name"] for c in inspect(engine).get_columns(table)}
    quote = engine.dialect.identifier_preparer.quote     # PostgreSQL needs "FoodListings" in quotes
    added = []
    with engine.begin() as conn:
        for name, sql_type in wanted.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE {quote(table)} ADD {quote(name)} {_sql_type(sql_type)} NULL"))
                added.append(name)
    return added


def migrate():
    Base.metadata.create_all(engine)   # new tables (Reviews, PasswordResetRequests, AuditLogs); existing ones are left alone
    for table, wanted in (("Users", NEW_USER_COLUMNS), ("FoodListings", NEW_LISTING_COLUMNS),
                          ("PickupRecords", NEW_PICKUP_COLUMNS)):
        added = _add_missing(table, wanted)
        print(f"{table}: added " + ", ".join(added) if added else f"{table}: already up to date.")


_done = False
_last_try = None


def ensure_schema_once():
    """Run migrate() once per server process (before the first request). Never stops the website.

    If it fails (for example the Neon database was still waking up) it is tried again after 30 seconds.
    """
    global _done, _last_try
    if _done or (_last_try is not None and time.monotonic() - _last_try < 30):
        return
    _last_try = time.monotonic()
    try:
        migrate()
        _done = True
    except Exception:  # noqa: BLE001 - run `python -m app.migrate` to see the full error
        logger.exception("Automatic database update failed")


if __name__ == "__main__":
    migrate()