"""Shared helpers for the synthetic (dry-run) evaluators.

The synthetic source-auditor and the synthetic packet-rater are independent entry
points but share two pieces of plumbing: resolving a persistent ``EvaluationRater``
row by display name, and loading an experiment's executions (or signalling that the
experiment is absent). Both live here so neither evaluator copies the other.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.infrastructure.models import EvaluationRater
from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.time import utc_now


async def get_or_create_rater(db: AsyncSession, display_name: str) -> EvaluationRater:
    """Fetch the synthetic rater with this display name, creating it if absent."""
    found = (
        await db.execute(
            select(EvaluationRater).where(EvaluationRater.display_name == display_name)
        )
    ).scalar_one_or_none()
    if found is not None:
        return found
    rater = EvaluationRater(
        rater_id=new_public_id(PublicIdPrefix.EVALUATION_RATER),
        display_name=display_name,
        created_at=utc_now(),
        updated_at=utc_now(),
    )
    db.add(rater)
    await db.flush()
    return rater


async def load_experiment_executions(
    db: AsyncSession, experiment_id: str
) -> list[ExperimentExecution] | None:
    """Executions for an experiment, or ``None`` if the experiment does not exist."""
    experiment = (
        await db.execute(select(Experiment).where(Experiment.experiment_id == experiment_id))
    ).scalar_one_or_none()
    if experiment is None:
        return None
    return list(
        (
            await db.execute(
                select(ExperimentExecution).where(
                    ExperimentExecution.experiment_db_id == experiment.id
                )
            )
        )
        .scalars()
        .all()
    )
