"""The plugin commands run as a process of their own, as a deploy runs them."""

from __future__ import annotations

import subprocess
import sys
from collections.abc import AsyncGenerator
from pathlib import Path

import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from tests.plugin_folder import write_plugin

BACKEND = Path(__file__).resolve().parents[1]


def _run(*arguments: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-m", "app.domains.content.plugins", *arguments],
        cwd=BACKEND,
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )


@pytest_asyncio.fixture
async def _cleaned_up(_test_engine: AsyncEngine) -> AsyncGenerator[None, None]:
    """The process commits to the test database; remove what it wrote once the test is done."""
    yield
    cleared = (
        ("content_plugins", "name", "cli-sync-check"),
        ("content_specifications", "kind", "cli_sync_check"),
        ("content_types", "slug", "cli-sync-check"),
        ("content_skills", "slug", "checking-worked-answers"),
    )
    async with _test_engine.begin() as connection:
        for table, column, value in cleared:
            await connection.execute(
                text(f"delete from {table} where {column} = :value"), {"value": value}
            )


def test_sync_installs_the_plugin_in_a_process_of_its_own_and_changes_nothing_the_second_time(
    db: AsyncSession, tmp_path: Path, _cleaned_up: None
) -> None:
    plugin = write_plugin(tmp_path / "p", "cli-sync-check", "cli-sync-check")
    first = _run("sync", str(plugin))
    second = _run("sync", str(plugin))
    listed = _run("list")

    assert first.returncode == 0, first.stderr
    assert "installed, revision 1" in first.stdout
    assert second.returncode == 0, second.stderr
    assert "revision 1" in second.stdout
    assert "cli-sync-check 1.0.0 r1" in listed.stdout
