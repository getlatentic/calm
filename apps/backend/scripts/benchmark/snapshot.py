"""The benchmark database saved once and put back before every run, so each run starts the same.

A run leaves what it made on the lesson; the next run would see it and change it instead of
making it. Putting the whole database back is simpler and surer than finding each row a run
wrote. The MySQL password reaches the client tools through a file only its owner can read, never
the command line.
"""

from __future__ import annotations

import os
import subprocess
import tempfile
import time
from collections.abc import Callable, Generator
from contextlib import contextmanager
from pathlib import Path
from typing import IO

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool

from app.db.session import SYNC_DATABASE_URL

#: The backend's migrations, which bring a snapshot saved on older code up to today's schema.
ALEMBIC_INI = Path(__file__).resolve().parents[2] / "alembic.ini"

#: The log of model calls is not put back: the runs' costs are read from it after later runs.
KEPT_TABLE = "generation_events"

#: Putting a dev database back takes seconds; one that takes this long has hung.
TIMEOUT_SECONDS = 600

#: How long the backend runs no statement on the database before it counts as done with the last
#: run: longer than a chat stream's poll, so a page's stream that just closed has stopped polling.
QUIET_SECONDS = 3.0
#: A backend busy this long after its turn ended is stuck; the restore would deadlock against it.
QUIET_TIMEOUT_SECONDS = 300.0
#: A connection idle inside a transaction holds its tables' locks but runs nothing, so the wait
#: above cannot see it; a restore blocked this long by one fails instead of hanging.
LOCK_WAIT_SECONDS = 60


@contextmanager
def _client_options() -> Generator[tuple[list[str], str]]:
    """The options that connect the MySQL tools to the app's database, and its name."""
    url = make_url(SYNC_DATABASE_URL)
    if url.database is None:
        raise SystemExit("DATABASE_URL names no database")
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".cnf", delete=True) as file:
        os.chmod(file.name, 0o600)
        file.write(
            "[client]\n"
            f"user={url.username or ''}\n"
            f"password={url.password or ''}\n"
            f"host={url.host or 'localhost'}\n"
            f"port={url.port or 3306}\n"
        )
        file.flush()
        yield [f"--defaults-extra-file={file.name}"], url.database


def save(path: Path) -> None:
    """Write the database to ``path``: every table's rows, and the call log's schema only."""
    with _client_options() as (options, database):
        with path.open("w", encoding="utf-8") as out:
            _dump(out, options, database, f"--ignore-table={database}.{KEPT_TABLE}")
        with tempfile.TemporaryFile("w+", encoding="utf-8") as schema:
            _dump(schema, options, database, "--no-data", "--skip-add-drop-table", KEPT_TABLE)
            schema.seek(0)
            created = schema.read().replace("CREATE TABLE `", "CREATE TABLE IF NOT EXISTS `", 1)
        with path.open("a", encoding="utf-8") as out:
            out.write(created)


def _dump(out: IO[str], options: list[str], database: str, *chosen: str) -> None:
    subprocess.run(  # noqa: S603 - fixed tools, arguments from the app's own config
        [  # noqa: S607
            "mysqldump",
            *options,
            "--single-transaction",
            "--no-tablespaces",
            "--set-gtid-purged=OFF",
            "--skip-masking-policies",
            database,
            *chosen,
        ],
        stdout=out,
        check=True,
        timeout=TIMEOUT_SECONDS,
    )


def _busy_connections() -> int:
    """Connections of the app's MySQL user running a statement on its database, besides this one."""
    engine = create_engine(SYNC_DATABASE_URL, poolclass=NullPool)
    try:
        with engine.connect() as connection:
            return int(
                connection.execute(
                    text(
                        "SELECT COUNT(*) FROM information_schema.processlist"
                        " WHERE db = DATABASE() AND command <> 'Sleep' AND id <> CONNECTION_ID()"
                    )
                ).scalar_one()
            )
    finally:
        engine.dispose()


def wait_until_quiet(
    busy: Callable[[], int] = _busy_connections,
    *,
    quiet: float = QUIET_SECONDS,
    timeout: float = QUIET_TIMEOUT_SECONDS,
    step: float = 0.5,
    clock: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], None] = time.sleep,
) -> None:
    """Return once the backend has run nothing on the database for ``quiet`` seconds."""
    started = clock()
    quiet_since: float | None = None
    while quiet_since is None or clock() - quiet_since < quiet:
        if clock() - started > timeout:
            raise TimeoutError(f"the backend was still busy on the database after {timeout:.0f}s")
        if busy():
            quiet_since = None
        elif quiet_since is None:
            quiet_since = clock()
        sleep(step)


def restore(path: Path) -> None:
    """Put the database back as ``path`` holds it, once the backend is done with the last run.

    The schema is then migrated to the code's, so a snapshot outlives the migrations after it.
    """
    wait_until_quiet()
    with _client_options() as (options, database), path.open("rb") as dump:
        subprocess.run(  # noqa: S603 - fixed tools, arguments from the app's own config
            [  # noqa: S607
                "mysql",
                *options,
                f"--init-command=SET SESSION lock_wait_timeout = {LOCK_WAIT_SECONDS}",
                database,
            ],
            stdin=dump,
            check=True,
            timeout=TIMEOUT_SECONDS,
        )
    command.upgrade(Config(str(ALEMBIC_INI)), "head")
