"""The plugin commands run as a process of their own, as a deploy runs them."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

BACKEND = Path(__file__).resolve().parents[1]
PLUGIN = BACKEND.parents[1] / "plugins" / "lesson-note-engine"


def _run(*arguments: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-m", "app.domains.content.plugins", *arguments],
        cwd=BACKEND,
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )


def test_sync_installs_the_plugin_in_a_process_of_its_own_and_changes_nothing_the_second_time(
    db: AsyncSession,
) -> None:
    first = _run("sync", str(PLUGIN))
    second = _run("sync", str(PLUGIN))
    listed = _run("list")

    assert first.returncode == 0, first.stderr
    assert "installed, revision 1" in first.stdout
    assert second.returncode == 0, second.stderr
    assert "revision 1" in second.stdout
    assert "lesson-note-engine 1.0.0 r1" in listed.stdout
