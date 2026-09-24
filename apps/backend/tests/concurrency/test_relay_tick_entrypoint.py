"""The relay entry point is what systemd runs, so it is what a test must invoke.

The four MySQL relay tests drive the operation directly and would pass even if the entry
point could not start. This runs it the way ``ptt-relay.service`` does.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[2]


def _run(**env_overrides: str) -> subprocess.CompletedProcess[str]:
    import os

    # The relay publishes what it delivers. An in-memory broker keeps the test's messages
    # off the developer's queue, where a worker would otherwise pick them up.
    env = {
        **os.environ,
        "CELERY_BROKER_URL": "memory://",
        "CELERY_RESULT_BACKEND": "cache+memory://",
        **env_overrides,
    }
    return subprocess.run(
        [sys.executable, "-m", "app.entrypoints.relay_tick"],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
        timeout=120,
    )


@pytest.mark.asyncio
async def test_the_entrypoint_delivers_a_pending_intent(session_factory) -> None:
    """Requesting session_factory is what builds the schema the child then queries.

    conftest already exports DATABASE_URL, so the subprocess reaches the same database;
    what it lacked was a schema, because this test asked for no database fixture.
    """
    import uuid

    from sqlalchemy import select, text

    from app.domains.experiments.domain import ExecutionStatus, Hypothesis
    from app.domains.experiments.domain.launch_events import DeliveryState
    from app.domains.experiments.infrastructure.models import (
        Experiment,
        ExperimentExecution,
        ExperimentLaunchEvent,
    )
    from app.shared.time import utc_now

    launch_event_id = f"ELE-{uuid.uuid4().hex[:12]}"
    experiment_db_id, execution_db_id = uuid.uuid4(), uuid.uuid4()
    async with session_factory() as session:
        await session.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        session.add(
            Experiment(
                id=experiment_db_id,
                experiment_id=f"EXP-{uuid.uuid4().hex[:8]}",
                experiment_code=f"TICK-{uuid.uuid4().hex[:8]}",
                investigation_db_id=uuid.uuid4(),
                teacher_workspace_id=uuid.uuid4(),
            )
        )
        session.add(
            ExperimentExecution(
                id=execution_db_id,
                execution_id=f"EXE-{uuid.uuid4().hex[:8]}",
                experiment_db_id=experiment_db_id,
                hypothesis=Hypothesis.H1.value,
                attempt_number=1,
                status=ExecutionStatus.QUEUED,
                created_at=utc_now(),
                updated_at=utc_now(),
            )
        )
        session.add(
            ExperimentLaunchEvent(
                id=uuid.uuid4(),
                launch_event_id=launch_event_id,
                execution_db_id=execution_db_id,
                pending_execution_db_id=execution_db_id,
                dispatch_kind="experiments.run_conditioned_execution",
                event_type="experiments.run_conditioned_execution",
                payload={"execution_id": "EXE-tick"},
                delivery_state=DeliveryState.PENDING,
                attempt_count=0,
                created_at=utc_now(),
            )
        )
        await session.commit()

    result = _run()
    assert result.returncode == 0, result.stderr

    async with session_factory() as session:
        statement = select(ExperimentLaunchEvent).where(
            ExperimentLaunchEvent.launch_event_id == launch_event_id
        )
        row = (await session.execute(statement)).scalar_one()
        assert row.delivery_state == DeliveryState.DELIVERED
        assert row.pending_execution_db_id is None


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
        "heavy=('fastapi','dspy','litellm','weasyprint');"
        "print(','.join(n for n in heavy if n in sys.modules))"
    )
    result = subprocess.run(
        [sys.executable, "-c", probe], cwd=BACKEND, capture_output=True, text=True, timeout=120
    )
    # Import hygiene is the assertion; a database failure still proves what was imported.
    loaded = result.stdout.strip().splitlines()[-1] if result.stdout.strip() else ""
    assert "dspy" not in loaded and "litellm" not in loaded and "weasyprint" not in loaded
    assert "fastapi" not in loaded, "the relay is not a web process"
