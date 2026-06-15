"""Database engine and session factory (Postgres + MySQL)."""

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.db.config import get_database_url, get_db_dialect, get_db_schema

DATABASE_URL = get_database_url()
DIALECT = get_db_dialect()

# Force the right driver per dialect by rewriting the URL's drivername rather
# than string-substituting the DSN — the latter is unsafe (e.g. "aiomysql://"
# contains the substring "mysql://", so a naive replace double-mangles it).
_BASE_URL = make_url(DATABASE_URL)

if DIALECT == "mysql":
    # aiomysql for async (FastAPI), pymysql for sync (Celery/scripts).
    ASYNC_DATABASE_URL = _BASE_URL.set(drivername="mysql+aiomysql")
    SYNC_DATABASE_URL = _BASE_URL.set(drivername="mysql+pymysql")
    # MySQL has no schema-within-a-database — the dedicated database is the
    # namespace, so there is no search_path to set.
    _CONNECT_ARGS: dict = {}
else:
    # Postgres: psycopg3 backs both async and sync.
    ASYNC_DATABASE_URL = _BASE_URL.set(drivername="postgresql+psycopg")
    SYNC_DATABASE_URL = _BASE_URL.set(drivername="postgresql+psycopg")
    # Pin every connection's search_path to the app's private schema (never
    # public); Alembic owns the schema's creation.
    _CONNECT_ARGS = {"options": f"-csearch_path={get_db_schema()}"}

# Async engine and session for FastAPI routes
# expire_on_commit=False prevents MissingGreenlet errors when accessing attributes after commit
engine = create_async_engine(ASYNC_DATABASE_URL, future=True, connect_args=_CONNECT_ARGS)
AsyncSessionLocal = async_sessionmaker(
    bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
)

# Sync engine and session for Celery tasks and scripts
sync_engine = create_engine(SYNC_DATABASE_URL, future=True, connect_args=_CONNECT_ARGS)
SessionLocal = sessionmaker(
    bind=sync_engine, autoflush=False, autocommit=False, future=True, expire_on_commit=False
)
