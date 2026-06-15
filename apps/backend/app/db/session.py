"""Database engine and session factory (MySQL)."""

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.db.config import get_database_url

DATABASE_URL = get_database_url()

# aiomysql for async (FastAPI), pymysql for sync (Celery/scripts). The driver is
# set on the configured URL rather than string-substituted.
_BASE_URL = make_url(DATABASE_URL)
ASYNC_DATABASE_URL = _BASE_URL.set(drivername="mysql+aiomysql")
SYNC_DATABASE_URL = _BASE_URL.set(drivername="mysql+pymysql")

# Async engine and session for FastAPI routes
# expire_on_commit=False prevents MissingGreenlet errors when accessing attributes after commit
engine = create_async_engine(ASYNC_DATABASE_URL, future=True)
AsyncSessionLocal = async_sessionmaker(
    bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
)

# Sync engine and session for Celery tasks and scripts
sync_engine = create_engine(SYNC_DATABASE_URL, future=True)
SessionLocal = sessionmaker(
    bind=sync_engine, autoflush=False, autocommit=False, future=True, expire_on_commit=False
)
