"""Database engine and session factory."""

from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.db.config import get_database_url, get_db_schema

DATABASE_URL = get_database_url()

# Ensure async URL uses postgresql+psycopg (psycopg3 async driver)
if "postgresql+psycopg" in DATABASE_URL:
    ASYNC_DATABASE_URL = DATABASE_URL
elif "postgresql://" in DATABASE_URL:
    ASYNC_DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://")
else:
    ASYNC_DATABASE_URL = DATABASE_URL

# Sync URL for Celery
SYNC_DATABASE_URL = DATABASE_URL

# Pin every connection's search_path to the app's private schema (never public),
# so unqualified table names resolve to it. Alembic owns the schema's creation.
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
