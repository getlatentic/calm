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
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import IO

from sqlalchemy.engine import make_url

from app.db.session import SYNC_DATABASE_URL

#: The log of model calls is not put back: the runs' costs are read from it after later runs.
KEPT_TABLE = "generation_events"

#: Putting a dev database back takes seconds; one that takes this long has hung.
TIMEOUT_SECONDS = 600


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


def restore(path: Path) -> None:
    """Put the database back as ``path`` holds it."""
    with _client_options() as (options, database), path.open("rb") as dump:
        subprocess.run(  # noqa: S603 - fixed tools, arguments from the app's own config
            ["mysql", *options, database],  # noqa: S607
            stdin=dump,
            check=True,
            timeout=TIMEOUT_SECONDS,
        )
