from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import DATABASE_URL

# Hosts such as Render give a URL starting with postgres:// or postgresql://; SQLAlchemy wants the driver name too.
_url = (DATABASE_URL or "").strip().strip('"').strip("'")
if not _url:
    raise RuntimeError(
        "DATABASE_URL is empty. Create backend/.env (copy .env.example), put a DATABASE_URL=... line in it, "
        "SAVE the file, and run the command again from inside the backend folder.")
if _url.startswith("postgres://"):
    _url = "postgresql+psycopg2://" + _url[len("postgres://"):]
elif _url.startswith("postgresql://"):
    _url = "postgresql+psycopg2://" + _url[len("postgresql://"):]

engine = create_engine(_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def get_db():
    # Hosts such as Vercel may skip startup events, so make sure new tables and columns exist before the first call.
    from app.migrate import ensure_schema_once      # imported here because migrate imports this module
    ensure_schema_once()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
