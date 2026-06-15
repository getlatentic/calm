from __future__ import annotations

import sys
from logging.config import fileConfig
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import engine_from_config, pool, text

from alembic import context

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

# override=False so an external DATABASE_URL (e.g. the test DB during pytest)
# wins over the dev value in .env. Standard env-var precedence: ambient
# environment beats project defaults. Production deploys set DATABASE_URL
# explicitly anyway; .env remains the local-dev fallback.
load_dotenv(override=False)

from app.db.config import get_database_url, get_db_schema  # noqa: E402
from app.db.metadata import target_metadata  # noqa: E402

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

config.set_main_option("sqlalchemy.url", get_database_url())


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        version_table_schema=get_db_schema(),
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    schema = get_db_schema()
    connectable = engine_from_config(
        config.get_section(config.config_ini_section) or {},
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        # The app's objects live in a private schema, never ``public``. Create it
        # and pin the search_path before any DDL so unqualified CREATE TABLE (and
        # the alembic_version table below) land there.
        connection.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{schema}"'))
        connection.execute(text(f'SET search_path TO "{schema}"'))

        # Our revision IDs (e.g. ``20260606_p57_lesson_plans_session_id_to_lesson_period_id``)
        # can exceed 59 characters; Alembic's auto-created ``alembic_version`` column is only
        # ``VARCHAR(32)`` and silently rejects writes beyond that with
        # ``StringDataRightTruncation``. Dev DB happened to have the column manually widened
        # to ``VARCHAR(255)`` long ago, hiding the bug. Pre-create the table with the wider
        # column so any fresh deploy (including the test DB) survives the upgrade.
        connection.execute(
            text(
                "CREATE TABLE IF NOT EXISTS alembic_version ("
                "version_num VARCHAR(255) NOT NULL, "
                "CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num))"
            )
        )
        connection.commit()

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            version_table_schema=schema,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
