"""Guard on ``ExecutionApplicationService.start_execution``:

- Only ONE generation per experiment+hypothesis may be in flight at a time —
  a second launch while one is queued/running/created is rejected (409).
- H1's C0–C3 conditions are FROZEN once they succeed: the ablation is fixed
  for reproducibility, and only C4 re-iterates via the teacher gate. So a new
  H1 launch after a succeeded H1 run is rejected (409). H2 is not frozen.

Both rejections must fire BEFORE any Celery dispatch, so these tests need no
worker and only a tiny fake repository.
"""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from typing import Any

import pytest

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_service import ExecutionApplicationService
from app.domains.experiments.domain import ExecutionStatus, Hypothesis


class _FakeRepo:
    """Returns an approved plan + a fixed prior-execution list; nothing else."""

    def __init__(self, executions: list[Any]) -> None:
        self._executions = executions
        self._experiment_db_id = uuid.uuid4()

    async def get_experiment(self, db: Any, experiment_id: str) -> Any:
        return SimpleNamespace(id=self._experiment_db_id, plan_version_id="LPV-test")

    async def get_plan_version(self, db: Any, plan_version_id: str) -> Any:
        return SimpleNamespace(status=PlanVersionStatus.APPROVED, session_plan={})

    async def list_executions_for_experiment(
        self, db: Any, experiment_db_id: uuid.UUID
    ) -> list[Any]:
        return self._executions

    async def list_condition_runs_for_executions(
        self, db: Any, execution_db_ids: Any
    ) -> list[Any]:
        # No partial/succeeded condition runs in these guard fixtures.
        return []


def _execution(status: ExecutionStatus, hypothesis: Hypothesis = Hypothesis.H1) -> Any:
    return SimpleNamespace(status=status, hypothesis=hypothesis.value)


async def _start(repo: _FakeRepo, hypothesis: Hypothesis) -> Any:
    service = ExecutionApplicationService(repository=repo)  # type: ignore[arg-type]
    return await service.start_execution(
        db=None,  # type: ignore[arg-type]
        experiment_id="EXP-test",
        hypothesis=hypothesis,
        runtime_snapshot=None,
        focal_case_count=1,
    )


@pytest.mark.asyncio
async def test_rejects_second_generation_while_one_is_in_flight() -> None:
    repo = _FakeRepo([_execution(ExecutionStatus.RUNNING)])
    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(repo, Hypothesis.H1)
    assert exc.value.status_code == 409
    assert exc.value.detail == "generation_already_in_progress"


@pytest.mark.asyncio
async def test_rejects_h1_regeneration_after_success() -> None:
    repo = _FakeRepo([_execution(ExecutionStatus.SUCCEEDED)])
    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(repo, Hypothesis.H1)
    assert exc.value.status_code == 409
    assert exc.value.detail == "h1_conditions_frozen"


@pytest.mark.asyncio
async def test_queued_in_flight_also_blocks() -> None:
    repo = _FakeRepo([_execution(ExecutionStatus.QUEUED)])
    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(repo, Hypothesis.H1)
    assert exc.value.detail == "generation_already_in_progress"


@pytest.mark.asyncio
async def test_failed_h1_does_not_freeze() -> None:
    """A *failed* H1 run must not freeze — retry has to get past the guard.

    The guard raises neither rejection; the call then proceeds to dispatch
    (a TypeError on the None db, NOT an ExperimentApplicationError), which is
    enough to prove the freeze/in-flight guards did not fire.
    """
    repo = _FakeRepo([_execution(ExecutionStatus.FAILED)])
    with pytest.raises(Exception) as exc:
        await _start(repo, Hypothesis.H1)
    assert not isinstance(exc.value, ExperimentApplicationError)
