"""Database configuration helpers.

Supports Postgres and MySQL. ``DATABASE_URL`` wins if set (the dialect is read
from its scheme); otherwise the DSN is composed from the ``DB_*`` parts using
``DB_DIALECT`` to pick the driver.
"""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict

# Sync driver per dialect. session.py derives the matching async driver.
_SYNC_DRIVERS = {"postgresql": "postgresql+psycopg", "mysql": "mysql+pymysql"}


class DatabaseSettings(BaseSettings):
    """Database connection settings, sourced from the environment / ``.env``."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str | None = None
    db_dialect: str = "postgresql"  # "postgresql" | "mysql"
    db_host: str = "localhost"
    db_port: str = "5432"
    db_name: str = "plan_to_tutor"
    db_user: str = "plan_to_tutor"
    db_password: str = "plan_to_tutor"
    # Postgres-only: the app's tables live in this private schema (never
    # ``public``); every connection's search_path points here. MySQL has no
    # schema-within-a-database, so there the dedicated database (``db_name``) is
    # the namespace and this is unused.
    db_schema: str = "lpcg"

    @property
    def dialect(self) -> str:
        if self.database_url:
            return "mysql" if self.database_url.startswith("mysql") else "postgresql"
        return self.db_dialect

    @property
    def url(self) -> str:
        if self.database_url:
            return self.database_url
        driver = _SYNC_DRIVERS.get(self.db_dialect, _SYNC_DRIVERS["postgresql"])
        return (
            f"{driver}://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )


def get_database_url() -> str:
    return DatabaseSettings().url


def get_db_dialect() -> str:
    return DatabaseSettings().dialect


def get_db_schema() -> str:
    return DatabaseSettings().db_schema
