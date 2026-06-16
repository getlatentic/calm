"""Experiment-execution control for the admin ops panel: list, re-dispatch, cancel.

This is the domain-aware half of the panel — raw Celery task ids are opaque, but a
stranded ``queued`` execution is the thing an admin actually needs to recover. The
``execution_id`` ties the two together (it is the conditioned-execution task's arg).
"""

from __future__ import annotations

import asyncio
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.experiments.domain.types import ExecutionStatus
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
)
from app.domains.ops.application import celery_ops
from app.infra.celery_app import celery_app

_CONDITIONED_TASK = "experiments.run_conditioned_execution"


def _row(
    execution: ExperimentExecution, experiment_id: str, experiment_code: str
) -> dict[str, Any]:
    status = execution.status
    return {
        "execution_id": execution.execution_id,
        "experiment_id": experiment_id,
        "experiment_code": experiment_code,
        "hypothesis": execution.hypothesis,
        "status": status.value if hasattr(status, "value") else str(status),
        "attempt_number": execution.attempt_number,
        "error_category": execution.error_category,
        "error_message": execution.error_message,
        "created_at": execution.created_at.isoformat() if execution.created_at else None,
        "updated_at": execution.updated_at.isoformat() if execution.updated_at else None,
    }


async def recent_executions(
    db: AsyncSession, *, limit: int = 50, status: str | None = None
) -> list[dict[str, Any]]:
    """Most-recent executions joined to their experiment, newest first."""
    stmt = (
        select(ExperimentExecution, Experiment.experiment_id, Experiment.experiment_code)
        .join(Experiment, Experiment.id == ExperimentExecution.experiment_db_id)
        .order_by(ExperimentExecution.created_at.desc())
        .limit(limit)
    )
    if status:
        stmt = stmt.where(ExperimentExecution.status == status)
    rows = (await db.execute(stmt)).all()
    return [_row(execution, exp_id, exp_code) for execution, exp_id, exp_code in rows]


async def _get(db: AsyncSession, execution_id: str) -> ExperimentExecution | None:
    return (
        (
            await db.execute(
                select(ExperimentExecution).where(
                    ExperimentExecution.execution_id == execution_id
                )
            )
        )
        .scalars()
        .first()
    )


async def _clear_generation(db: AsyncSession, execution: ExperimentExecution) -> None:
    """Drop any partial output of a prior attempt so a re-run is idempotent.

    The conditioned runner appends condition runs (and their artefacts) on each
    run, so re-dispatching a partially-run execution without clearing would
    duplicate them. A stranded ``queued`` execution has none of this, so the
    deletes are no-ops there — the common recovery case stays clean either way.
    """
    run_ids = (
        (
            await db.execute(
                select(ExperimentConditionRun.experiment_condition_run_id).where(
                    ExperimentConditionRun.execution_db_id == execution.id
                )
            )
        )
        .scalars()
        .all()
    )
    if run_ids:
        await db.execute(
            delete(Artefact).where(Artefact.experiment_condition_run_id.in_(run_ids))
        )
    await db.execute(
        delete(ExperimentFocalCase).where(ExperimentFocalCase.execution_db_id == execution.id)
    )
    await db.execute(
        delete(ExperimentConditionRun).where(
            ExperimentConditionRun.execution_db_id == execution.id
        )
    )


async def redispatch(db: AsyncSession, execution_id: str) -> dict[str, Any]:
    """Re-queue an execution (recovers a stranded ``queued`` / ``failed`` one).

    Idempotent: any partial output from a prior attempt is cleared first, so a
    re-run never duplicates condition runs.
    """
    execution = await _get(db, execution_id)
    if execution is None:
        return {"ok": False, "detail": "execution_not_found"}
    await _clear_generation(db, execution)
    execution.status = ExecutionStatus.QUEUED
    execution.error_message = None
    execution.error_category = None
    await db.commit()
    celery_app.send_task(_CONDITIONED_TASK, args=[execution_id], queue="artefacts")
    return {"ok": True, "execution_id": execution_id, "status": ExecutionStatus.QUEUED.value}


async def cancel(db: AsyncSession, execution_id: str) -> dict[str, Any]:
    """Revoke the running task (if any) and mark the execution failed."""
    execution = await _get(db, execution_id)
    if execution is None:
        return {"ok": False, "detail": "execution_not_found"}
    task_id = await asyncio.to_thread(celery_ops.find_task_for_execution, execution_id)
    if task_id:
        await asyncio.to_thread(celery_ops.revoke_task, task_id)
    execution.status = ExecutionStatus.FAILED
    execution.error_category = "cancelled"
    execution.error_message = "Cancelled by admin from the ops panel."
    await db.commit()
    return {
        "ok": True,
        "execution_id": execution_id,
        "status": ExecutionStatus.FAILED.value,
        "revoked_task_id": task_id,
    }
