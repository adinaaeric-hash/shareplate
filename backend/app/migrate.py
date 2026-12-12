"""Add the profile columns to an existing Users table (safe to run more than once).

    python -m app.migrate

New databases created from sql/schema.sql or by the seed script already have them.
"""
from sqlalchemy import inspect, text

import app.models  # noqa: F401
from app.database import engine

NEW_USER_COLUMNS = {"address": "NVARCHAR(250)", "bio": "NVARCHAR(500)", "opening_hours": "NVARCHAR(100)",
                    "website": "NVARCHAR(150)", "image_url": "NVARCHAR(300)", "avatar_url": "NVARCHAR(300)",
                    "avatar_image": "BINARY", "cover_image": "BINARY"}


NEW_LISTING_COLUMNS = {"image_url": "NVARCHAR(300)", "image_data": "BINARY"}


def _add_missing(table, wanted):
    existing = {c["name"] for c in inspect(engine).get_columns(table)}
    added = []
    with engine.begin() as conn:
        for name, sql_type in wanted.items():
            if name not in existing:
                if sql_type == "BINARY":   # SQLite calls it BLOB, SQL Server VARBINARY(MAX)
                    sql_type = "BLOB" if engine.dialect.name == "sqlite" else (
                        "BYTEA" if engine.dialect.name == "postgresql" else "VARBINARY(MAX)")
                conn.execute(text(f"ALTER TABLE {table} ADD {name} {sql_type} NULL"))
                added.append(name)
    return added


def migrate():
    added = _add_missing("Users", NEW_USER_COLUMNS)
    print("Added columns: " + ", ".join(added) if added else "Users table is already up to date.")
    added = _add_missing("FoodListings", NEW_LISTING_COLUMNS)
    print("Added listing columns: " + ", ".join(added) if added else "FoodListings table is already up to date.")


if __name__ == "__main__":
    migrate()
