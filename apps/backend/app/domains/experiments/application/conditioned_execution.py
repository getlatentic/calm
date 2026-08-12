"""Conduct one claimed conditioned experiment and record its terminal status."""

import asyncio
import logging

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.domains.experiments.application.execution_errors import classify_execution_error
from app.domains.experiments.application.execution_lifecycle import (
    claim_execution,
    finalize_execution,
)
from app.domains.experiments.application.execution_outcome import (
    CompletionStatus,
    ExperimentOutcome,
    completion_status_for,
)
from app.domains.experiments.application.h1_execution import run_h1_execution
from app.domains.experiments.application.h2_execution import run_h2_execution
from app.domains.experiments.application.synthetic_progress import publish_synthetic_progress
from app.domains.experiments.domain.types import (
    ExecutionErrorCategory,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.conditions.study_design import (
    PILOT_ONE_LESSON_CONFIG,
    StudyDesignConfig,
)
from app.domains.experiments.study_pack.workflow.progress import ProgressSink
from app.shared.json_types import JsonObject

logger = logging.getLogger(__name__)


async def conduct_conditioned_execution(
    execution_id: str,
    study_config: StudyDesignConfig | None = None,
) -> None:
    """Claim, conduct, classify, and finalize one conditioned experiment."""
    config = study_config or PILOT_ONE_LESSON_CONFIG
    async with AsyncSessionLocal() as db:
        execution = await claim_execution(db, execution_id)
        if execution is None:
            return
        publish = await _progress_publisher(db, execution)

        try:
            outcome = await run_hypothesis(
                db=db,
                execution=execution,
                study_config=config,
                publish=publish,
            )
        except asyncio.CancelledError:
            # Shutdown or task timeout. Record it before unwinding, or the row is
            # stranded RUNNING and nothing retries what looks like work in progress.
            logger.warning("conditioned execution cancelled: %s", execution_id)
            await _record_failure(
                execution_id,
                publish,
                error="execution cancelled before it finished",
                error_category=ExecutionErrorCategory.CANCELLED,
            )
            raise
        except Exception as exc:  # noqa: BLE001 - terminal failure is persisted here
            logger.exception("conditioned execution failed: %s", execution_id)
            await _record_failure(
                execution_id,
                publish,
                error=str(exc),
                error_category=classify_execution_error(exc),
            )
            return

        completion = completion_status_for(outcome)
        await finalize_execution(
            db,
            execution_id,
            status=completion.status,
            error=completion.error,
            error_category=completion.error_category,
        )
        publish(_terminal_event(completion))


async def run_hypothesis(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    study_config: StudyDesignConfig,
    publish: ProgressSink,
) -> ExperimentOutcome:
    """Announce the work, then run the use case for this execution's hypothesis."""
    if execution.hypothesis == Hypothesis.H1.value:
        generating = len(study_config.conditions_to_generate())
        publish(_start_event(f"Generating {generating} study pack(s)…", total=generating))
        return await run_h1_execution(
            db=db,
            execution=execution,
            study_config=study_config,
            on_progress=publish,
        )
    if execution.hypothesis == Hypothesis.H2.value:
        publish(_start_event("Generating personalised packs (P0/P1)…"))
        return await run_h2_execution(db=db, execution=execution, on_progress=publish)
    raise ValueError(f"unsupported experiment hypothesis: {execution.hypothesis}")


async def _record_failure(
    execution_id: str,
    publish: ProgressSink,
    *,
    error: str,
    error_category: ExecutionErrorCategory,
) -> None:
    """Finalize through a fresh session — whatever failed may have poisoned the last one."""
    async with AsyncSessionLocal() as db:
        await finalize_execution(
            db,
            execution_id,
            status=ExecutionStatus.FAILED,
            error=error,
            error_category=error_category.value,
        )
    publish({"type": "error", "phase": "generation", "message": error})


async def _progress_publisher(
    db: AsyncSession,
    execution: ExperimentExecution,
) -> ProgressSink:
    """Publish this experiment's live progress, or say why none will be published."""
    experiment = await ExperimentRepository().get_experiment_by_db_id(
        db,
        execution.experiment_db_id,
    )
    if experiment is None:
        logger.warning(
            "execution %s has no experiment row; publishing no progress",
            execution.execution_id,
        )
        return _discard_progress

    def publish(event: JsonObject) -> None:
        publish_synthetic_progress(experiment.experiment_id, {**event, "flow": "generation"})

    return publish


def _discard_progress(event: JsonObject) -> None:
    """Drop progress nobody can be subscribed to."""
    del event


def _start_event(message: str, *, total: int | None = None) -> JsonObject:
    """Announce work about to begin, with its size when that is known up front."""
    event: JsonObject = {"type": "start", "phase": "generation", "message": message}
    if total is not None:
        event |= {"done": 0, "total": total}
    return event


def _terminal_event(completion: CompletionStatus) -> JsonObject:
    """One terminal event per run: done when it succeeded, error when it did not."""
    return {
        "type": "done" if completion.status == ExecutionStatus.SUCCEEDED else "error",
        "phase": "generation",
        "message": completion.summary,
    }
