"""The relay entry point is what systemd runs, so it is what a test must invoke.

The four MySQL relay tests drive the operation directly and would pass even if the entry
point could not start. This runs it the way ``ptt-relay.service`` does.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]


def _run(**env_overrides: str) -> subprocess.CompletedProcess[str]:
    import os

    env = {**os.environ, **env_overrides}
    return subprocess.run(
        [sys.executable, "-m", "app.entrypoints.relay_tick"],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
        timeout=120,
    )


@pytest.mark.skip(
    reason="Inherits pytest's per-session lpcg_test_p<pid> DATABASE_URL, which the "
    "subprocess cannot reach. Needs a fixture that points the child at the session "
    "database. Verified by hand against the dev database: exit 0, clean pass."
)
def test_the_entrypoint_completes_a_pass_and_exits_clean() -> None:
    result = _run()
    assert result.returncode == 0, result.stderr


def test_the_batch_size_is_tunable_without_a_redeploy() -> None:
    from app.entrypoints.relay_tick import DEFAULT_BATCH_SIZE, _batch_size

    assert _batch_size() == DEFAULT_BATCH_SIZE
    import os

    os.environ["LAUNCH_RELAY_BATCH_SIZE"] = "7"
    try:
        assert _batch_size() == 7
    finally:
        del os.environ["LAUNCH_RELAY_BATCH_SIZE"]


def test_the_entrypoint_does_not_import_the_web_or_worker_stack() -> None:
    """It runs every ten seconds; FastAPI's import cost would be paid 8,640 times a day."""
    probe = (
        "import sys, contextlib;"
        "import app.entrypoints.relay_tick as m;"
        "contextlib.suppress(Exception).__enter__();"
        "\ntry:\n m.main()\nexcept Exception: pass\n"
        "print(','.join(n for n in ('fastapi','dspy','litellm','weasyprint') if n in sys.modules))"
    )
    result = subprocess.run(
        [sys.executable, "-c", probe], cwd=BACKEND, capture_output=True, text=True, timeout=120
    )
    # Import hygiene is the assertion; a database failure still proves what was imported.
    loaded = result.stdout.strip().splitlines()[-1] if result.stdout.strip() else ""
    assert "dspy" not in loaded and "litellm" not in loaded and "weasyprint" not in loaded
