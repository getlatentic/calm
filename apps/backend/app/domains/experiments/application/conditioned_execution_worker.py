"""Conduct one claimed conditioned experiment and record its terminal status."""

import logging

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.domains.experiments.application.execution_errors import classify_execution_error
from app.domains.experiments.application.execution_lifecycle import (
    claim_execution,
    finalize_execution,
)
from app.domains.experiments.application.execution_outcome import ExperimentOutcome, completion_for
from app.domains.experiments.application.execution_service import ExecutionApplicationService
from app.domains.experiments.application.h1_execution import run_h1_execution
from app.domains.experiments.application.synthetic_progress import publish_synthetic_progress
from app.domains.experiments.domain.types import ExecutionStatus, Hypothesis
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.conditions.study_design import (
    PILOT_ONE_LESSON_CONFIG,
    StudyDesignConfig,
)
from app.domains.experiments.study_pack.workflow.h1.execution import ProgressSink
from app.shared.json_types import JsonObject

logger = logging.getLogger(__name__)


async def run_conditioned_execution(
    execution_id: str,
    study_config: StudyDesignConfig | None = None,
) -> None:
    """Claim, conduct, classify, and finalize one conditioned experiment."""
    config = study_config or PILOT_ONE_LESSON_CONFIG
    async with AsyncSessionLocal() as db:
        execution = await claim_execution(db, execution_id)
        if execution is None:
            return

        experiment = await ExperimentRepository().get_experiment_by_db_id(
            db,
            execution.experiment_db_id,
        )
        experiment_id = experiment.experiment_id if experiment is not None else None

        def report(event: JsonObject) -> None:
            if experiment_id is not None:
                publish_synthetic_progress(
                    experiment_id,
                    {**event, "flow": "generation"},
                )

        try:
            outcome = await _conduct(
                db=db,
                execution=execution,
                study_config=config,
                report=report,
            )
        except Exception as exc:  # noqa: BLE001 - terminal failure is persisted here
            logger.exception("conditioned execution failed: %s", execution_id)
            await db.rollback()
            await finalize_execution(
                db,
                execution_id,
                status=ExecutionStatus.FAILED,
                error=str(exc),
                error_category=classify_execution_error(exc).value,
            )
            report(
                {
                    "type": "error",
                    "phase": "generation",
                    "message": "generation failed",
                }
            )
            return

        completion = completion_for(outcome)
        await finalize_execution(
            db,
            execution_id,
            status=completion.status,
            error=completion.error,
            error_category=completion.error_category,
        )
        if completion.status == ExecutionStatus.FAILED:
            report(
                {
                    "type": "error",
                    "phase": "generation",
                    "message": "generation partially completed",
                }
            )


async def _conduct(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    study_config: StudyDesignConfig,
    report: ProgressSink,
) -> ExperimentOutcome:
    """Run the hypothesis-specific use case for one claimed execution."""
    if execution.hypothesis == Hypothesis.H1.value:
        return await run_h1_execution(
            db=db,
            execution=execution,
            study_config=study_config,
            on_progress=report,
        )
    if execution.hypothesis == Hypothesis.H2.value:
        report(
            {
                "type": "start",
                "phase": "generation",
                "message": "Generating personalised packs (P0/P1)…",
            }
        )
        outcome = await ExecutionApplicationService().run_h2_conditioned(
            db=db,
            execution=execution,
        )
        report(
            {
                "type": "done",
                "phase": "generation",
                "message": "H2 generation complete",
            }
        )
        return outcome
    raise ValueError(f"unsupported experiment hypothesis: {execution.hypothesis}")
