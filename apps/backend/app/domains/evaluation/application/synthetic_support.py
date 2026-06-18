"""Shared helpers for the synthetic (dry-run) evaluators.

The synthetic source-auditor and the synthetic packet-rater are independent entry
points but share two pieces of plumbing: resolving a persistent ``EvaluationRater``
row by display name, and loading an experiment's executions (or signalling that the
experiment is absent). Both live here so neither evaluator copies the other.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.infrastructure.models import EvaluationRater
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.time import utc_now

if TYPE_CHECKING:
    from app.domains.experiments.infrastructure.models import ExperimentExecution


async def get_or_create_rater(db: AsyncSession, display_name: str) -> EvaluationRater:
    """Ensure the synthetic rater with this display name exists, and return it.

    Each rater is its own atomic unit of work (a committed get-or-create on reference data),
    NOT part of the caller's batch transaction. That matters because ``synthetic_rater`` builds
    several raters in a dict comprehension: if they shared one transaction, a unique-conflict on
    a later persona would force a rollback that also discarded the raters already added for
    earlier personas. Committing each one independently makes that impossible — and is safe for
    the callers, which both resolve their raters *before* doing any of their own writes
    (``expire_on_commit=False`` keeps their already-loaded rows usable across the commit).
    """
    found = (
        await db.execute(
            select(EvaluationRater).where(EvaluationRater.display_name == display_name)
        )
    ).scalar_one_or_none()
    if found is not None:
        return found
    db.add(
        EvaluationRater(
            rater_id=new_public_id(PublicIdPrefix.EVALUATION_RATER),
            display_name=display_name,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
    )
    try:
        await db.commit()
    except IntegrityError:
        # A concurrent synthetic run committed the same-named rater between the select above and
        # this commit (display_name is unique). Converge to the winner — the documented
        # get-or-create behaviour, not a batch-aborting 500 — by discarding our failed insert.
        await db.rollback()
    # Return the canonical row (ours or the rival's) from a clean read. Running after the
    # commit/rollback, it gets a fresh REPEATABLE READ snapshot that sees the winner, and yields
    # an attached, fully-loaded object.
    return (
        await db.execute(
            select(EvaluationRater).where(EvaluationRater.display_name == display_name)
        )
    ).scalar_one()


async def load_experiment_executions(
    db: AsyncSession,
    experiment_id: str,
    *,
    repository: ExperimentRepositoryPort,
) -> list[ExperimentExecution] | None:
    """Return the executions for an experiment, or ``None`` if the experiment does not exist."""
    experiment = await repository.get_experiment(db, experiment_id)
    if experiment is None:
        return None
    return list(await repository.list_executions_for_experiment(db, experiment.id))
