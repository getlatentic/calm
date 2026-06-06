"""Shared loader for an experiment's executions, packets, and condition-code map.

The export and statistics application services each need the same fan-out — an
experiment's executions, every packet under them, and the condition-run -> code
map — so it lives here rather than being copied into both.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.infrastructure.models import EvaluationPacket
from app.domains.experiments.application.ports import ExperimentRepositoryPort

if TYPE_CHECKING:
    from app.domains.experiments.infrastructure.models import (
        Experiment,
        ExperimentExecution,
    )


async def load_executions_packets_run_codes(
    experiment_repository: ExperimentRepositoryPort, db: AsyncSession, experiment_id: str
) -> tuple[Experiment, list[ExperimentExecution], list[EvaluationPacket], dict[str, str]]:
    """Load the experiment, its executions + packets, and the condition-run -> code map.

    Raises ``EvaluationApplicationError(404)`` if the experiment does not exist.
    """
    experiment = await experiment_repository.get_experiment(db, experiment_id)
    if experiment is None:
        raise EvaluationApplicationError(404, "experiment_not_found")
    executions = await experiment_repository.list_executions_for_experiment(db, experiment.id)
    packets: list[EvaluationPacket] = []
    run_code: dict[str, str] = {}
    for execution in executions:
        packets.extend(await experiment_repository.list_packets(db, execution.id))
        for run in await experiment_repository.list_condition_runs(db, execution.id):
            run_code[run.experiment_condition_run_id] = run.condition_code
    return experiment, executions, packets, run_code
