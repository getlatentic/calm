"""Claim and finalize one conditioned experiment worker attempt."""

import logging

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.types import ExecutionStatus
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.infra.celery_app import MAX_TASK_DELIVERIES
from app.shared.time import utc_now

logger = logging.getLogger(__name__)

_TERMINAL_STATUSES = (ExecutionStatus.SUCCEEDED, ExecutionStatus.FAILED)


async def claim_execution(
    db: AsyncSession,
    execution_id: str,
) -> ExperimentExecution | None:
    """Claim a runnable execution and clear output from its previous attempt."""
    repository = ExperimentRepository()
    execution = await repository.get_execution_for_update(db, execution_id)
    if execution is None:
        logger.warning("conditioned execution not found: %s", execution_id)
        return None
    if execution.status in _TERMINAL_STATUSES:
        logger.info("execution %s already %s; skipping run", execution_id, execution.status)
        return None

    execution.delivery_count = (execution.delivery_count or 0) + 1
    if execution.delivery_count > MAX_TASK_DELIVERIES:
        execution.status = ExecutionStatus.FAILED
        execution.error_message = f"exceeded {MAX_TASK_DELIVERIES} deliveries (poison message)"
        execution.error_category = "poison"
        execution.updated_at = utc_now()
        await db.commit()
        logger.error(
            "execution %s poison-bounded after %s deliveries; marked FAILED",
            execution_id,
            execution.delivery_count,
        )
        return None

    await repository.clear_execution_generation(db, execution.id)
    execution.status = ExecutionStatus.RUNNING
    execution.updated_at = utc_now()
    await db.commit()
    return execution


async def finalize_execution(
    db: AsyncSession,
    execution_id: str,
    *,
    status: ExecutionStatus,
    error: str | None = None,
    error_category: str | None = None,
) -> None:
    """Finalize the attempt if it still owns RUNNING; otherwise discard its output."""
    repository = ExperimentRepository()
    execution = await repository.get_execution_for_update(db, execution_id)
    if execution is None:
        await db.rollback()
        logger.info("execution %s disappeared before finalization", execution_id)
        return
    if execution.status != ExecutionStatus.RUNNING:
        current_status = execution.status
        await repository.clear_execution_generation(db, execution.id)
        await db.commit()
        logger.info(
            "execution %s no longer RUNNING (now %s); discarded generated output",
            execution_id,
            current_status,
        )
        return

    execution.status = status
    execution.error_message = error
    execution.error_category = error_category
    execution.updated_at = utc_now()
    await db.commit()
