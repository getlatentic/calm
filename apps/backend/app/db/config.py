"""Database configuration helpers."""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class DatabaseSettings(BaseSettings):
    """Database connection settings, sourced from the environment / ``.env``.

    Mirrors the previous hand-rolled ``os.getenv`` logic exactly: the same env
    var names, the same defaults, and the same DSN. ``DATABASE_URL`` wins if set;
    otherwise the DSN is composed from the individual ``DB_*`` parts.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str | None = None
    db_host: str = "localhost"
    db_port: str = "5432"
    db_name: str = "plan_to_tutor"
    db_user: str = "plan_to_tutor"
    db_password: str = "plan_to_tutor"
    # The app's tables live in a dedicated (private) schema, never ``public``.
    # Alembic creates it; every connection's search_path points here so
    # unqualified DDL/queries resolve to it. Same value in local + prod.
    db_schema: str = "lpcg"

    @property
    def url(self) -> str:
        if self.database_url:
            return self.database_url
        return (
            f"postgresql+psycopg://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )


def get_database_url() -> str:
    return DatabaseSettings().url


def get_db_schema() -> str:
    return DatabaseSettings().db_schema
