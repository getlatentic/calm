"""Celery task: run a conditioned experiment execution via the spec pipeline.

H1 generation is multi-call and slow, so it runs in the background (the
``artefacts`` queue) exactly like the artefact build jobs. The async core is a
plain function so it can also be invoked directly in tests without a worker.
"""

from __future__ import annotations

import logging
import os
from collections.abc import Callable
from typing import Any, cast

os.environ["LITELLM_TELEMETRY"] = "False"
import litellm  # noqa: E402

cast(Any, litellm).telemetry = False
cast(Any, litellm).success_callback = []
cast(Any, litellm).failure_callback = []

from sqlalchemy import select  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (  # noqa: E402
    PlanVersion,
)
from app.domains.experiments.application.execution_errors import (  # noqa: E402
    classify_execution_error,
)
from app.domains.experiments.domain.types import (  # noqa: E402
    ConditionedInputsMissingError,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.infrastructure.models import (  # noqa: E402
    Experiment,
    ExperimentExecution,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository  # noqa: E402
from app.domains.experiments.study_pack.runner import ConditionedExperimentRunner  # noqa: E402
from app.domains.experiments.study_pack.study_design import (  # noqa: E402
    PILOT_ONE_LESSON_CONFIG,
    StudyDesignConfig,
)
from app.infra.celery_app import MAX_TASK_DELIVERIES, celery_app  # noqa: E402
from app.infra.litellm_worker import reset_litellm_logging_worker  # noqa: E402
from app.infra.worker_async import run_in_worker  # noqa: E402
from app.shared.session_plan_view import SessionPlanView  # noqa: E402
from app.shared.time import utc_now  # noqa: E402

logger = logging.getLogger(__name__)

_TERMINAL_STATUSES = (ExecutionStatus.SUCCEEDED, ExecutionStatus.FAILED)


async def _claim_execution(db: AsyncSession, execution_id: str) -> ExperimentExecution | None:
    """Lock + claim the execution for this worker run; ``None`` if it should be skipped.

    Returns the execution (flipped to RUNNING and committed) when this run should proceed;
    ``None`` when a terminal status means it's already done or was cancelled. A stale
    RUNNING (a crashed predecessor redelivered under ``acks_late``) is taken over. Clears
    any partial output of a prior attempt first, so the run is idempotent on re-entry.
    The RUNNING claim is what lets a concurrent redispatch/cancel detect this run — and
    lets this run's terminal write detect theirs.
    """
    repo = ExperimentRepository()
    execution = await repo.get_execution_for_update(db, execution_id)
    if execution is None:
        logger.warning("conditioned execution not found: %s", execution_id)
        return None
    if execution.status in _TERMINAL_STATUSES:
        logger.info("execution %s already %s; skipping run", execution_id, execution.status)
        return None
    execution.delivery_count = (execution.delivery_count or 0) + 1
    if execution.delivery_count > MAX_TASK_DELIVERIES:
        # Poison message: this task has crashed the worker MAX_TASK_DELIVERIES times and keeps
        # being redelivered. Stop the loop — mark FAILED so it stops wedging the solo worker.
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
    await repo.clear_execution_generation(db, execution.id)
    execution.status = ExecutionStatus.RUNNING
    execution.updated_at = utc_now()
    await db.commit()
    return execution


async def _finalize_execution(
    db: AsyncSession,
    execution_id: str,
    *,
    status: ExecutionStatus,
    error: str | None = None,
    error_category: str | None = None,
) -> None:
    """Write the terminal status under the lock — only if this run still owns it.

    If a cancel or redispatch changed the status away from RUNNING while we generated, our
    result is stale and must be discarded. ``run_h1``/``run_h2`` COMMIT this run's condition
    runs incrementally during generation, so a plain rollback would leave them orphaned under
    the new (FAILED/QUEUED) status — instead we ``clear_execution_generation`` to actually
    remove them. The locked read uses ``populate_existing`` so we see the DB's current status,
    not the worker's cached RUNNING.
    """
    repo = ExperimentRepository()
    execution = await repo.get_execution_for_update(db, execution_id)
    if execution is None or execution.status != ExecutionStatus.RUNNING:
        current_status = execution.status if execution is not None else None
        if execution is not None:
            # Snapshot id before any rollback-expiry risk, then delete this run's now-orphaned
            # committed output and commit the cleanup, leaving the winner's status intact.
            await repo.clear_execution_generation(db, execution.id)
            await db.commit()
        else:
            await db.rollback()
        logger.info(
            "execution %s no longer RUNNING (now %s); discarded this run's generated output",
            execution_id,
            current_status,
        )
        return
    execution.status = status
    execution.error_message = error
    execution.error_category = error_category
    execution.updated_at = utc_now()
    await db.commit()


async def run_conditioned_execution_async(
    execution_id: str, study_config: StudyDesignConfig | None = None
) -> None:
    """Run an experiment execution via the spec pipeline (H1 ablation or H2 P0/P1).

    Each condition becomes a reproducible ExperimentConditionRun with a
    materialised PostClassReviewPack artefact; the execution is then marked
    succeeded (or failed, with the error recorded).
    """
    config = study_config or PILOT_ONE_LESSON_CONFIG
    async with AsyncSessionLocal() as db:
        # Claim under the execution lock: flips QUEUED/CREATED (or a crashed RUNNING) to
        # RUNNING after clearing any partial prior attempt. None = not found, or already
        # terminal (a redelivery after completion, or a cancel landed first) → don't run.
        execution = await _claim_execution(db, execution_id)
        if execution is None:
            return

        from app.domains.experiments.application.synthetic_progress import (
            publish_synthetic_progress,
        )

        experiment = (
            (
                await db.execute(
                    select(Experiment).where(Experiment.id == execution.experiment_db_id)
                )
            )
            .scalars()
            .first()
        )
        experiment_id = experiment.experiment_id if experiment is not None else None

        def on_progress(event: dict) -> None:
            if experiment_id is not None:
                publish_synthetic_progress(experiment_id, {**event, "flow": "generation"})

        try:
            if execution.hypothesis == Hypothesis.H1.value:
                await _run_h1(db=db, execution=execution, config=config, on_progress=on_progress)
            elif execution.hypothesis == Hypothesis.H2.value:
                from app.domains.experiments.application.execution_service import (
                    ExecutionApplicationService,
                )

                on_progress(
                    {
                        "type": "start",
                        "phase": "generation",
                        "message": "Generating personalised packs (P0/P1)…",
                    }
                )
                await ExecutionApplicationService().run_h2_conditioned(db=db, execution=execution)
                on_progress(
                    {"type": "done", "phase": "generation", "message": "H2 generation complete"}
                )
            else:
                return
        except Exception as exc:  # noqa: BLE001 - record failure on the execution
            logger.exception("conditioned execution failed: %s", execution_id)
            # Roll back the poisoned session, then write FAILED under the lock — but only
            # if this run still owns RUNNING (a cancel/redispatch may have taken over while
            # we generated). Re-fetching inside _finalize also avoids the rollback-expiry
            # hazard (it never touches the now-expired claimed object).
            await db.rollback()
            await _finalize_execution(
                db,
                execution_id,
                status=ExecutionStatus.FAILED,
                error=str(exc),
                # Classify by exception type at the catch site, so the UI reads a
                # structured category rather than matching the raw message.
                error_category=classify_execution_error(exc).value,
            )
            on_progress({"type": "error", "phase": "generation", "message": "generation failed"})
            return
        # Commit the generated condition runs + SUCCEEDED together, under the lock, iff
        # this run still owns RUNNING; otherwise discard (a concurrent cancel/redispatch won).
        await _finalize_execution(db, execution_id, status=ExecutionStatus.SUCCEEDED)


async def _load_h1_context(
    db: AsyncSession, execution: ExperimentExecution
) -> tuple[Experiment, str, SessionPlanView]:
    """Resolve the experiment, its (frozen) plan_version_id, and validated session plan."""
    experiment = (
        (await db.execute(select(Experiment).where(Experiment.id == execution.experiment_db_id)))
        .scalars()
        .first()
    )
    if experiment is None or experiment.plan_version_id is None:
        raise ConditionedInputsMissingError("conditioned_execution_inputs_missing")
    plan_version_id = experiment.plan_version_id
    plan_version = (
        (await db.execute(select(PlanVersion).where(PlanVersion.version_id == plan_version_id)))
        .scalars()
        .first()
    )
    if plan_version is None or plan_version.session_plan is None:
        raise ConditionedInputsMissingError("conditioned_execution_inputs_missing")
    try:
        session_plan = SessionPlanView.model_validate(plan_version.session_plan)
    except Exception as exc:
        raise ConditionedInputsMissingError("conditioned_execution_inputs_missing") from exc
    return experiment, plan_version_id, session_plan


async def _run_h1(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    config: StudyDesignConfig,
    on_progress: Callable[[dict], None] | None = None,
) -> None:
    experiment, plan_version_id, session_plan = await _load_h1_context(db, execution)
    await ConditionedExperimentRunner().run_h1(
        db=db,
        execution_db_id=execution.id,
        execution_id=execution.execution_id,
        experiment_id=experiment.experiment_id,
        lesson_id=plan_version_id,
        plan_version_id=plan_version_id,
        session_plan=session_plan,
        study_config=config,
        on_progress=on_progress,
    )


async def retry_condition_async(execution_id: str, condition_code: str) -> None:
    """Regenerate one failed H1 condition; flip the execution to succeeded once complete.

    A re-failure leaves the condition FAILED (still retryable).
    """
    from app.domains.experiments.domain.types import ConditionCode

    async with AsyncSessionLocal() as db:
        # Lock the execution FOR UPDATE for the duration of regenerate_condition's
        # delete+reinsert (held until its commit). Without it the retry's per-condition
        # delete/reinsert races a concurrent ops redispatch's clear + full re-run on the
        # same execution → duplicate (execution, condition_code) rows (there's no DB unique
        # on that pair; the lock is the only serializer, same as the worker/ops paths use).
        execution = await ExperimentRepository().get_execution_for_update(db, execution_id)
        if execution is None:
            logger.warning("retry: execution not found: %s", execution_id)
            return
        experiment, plan_version_id, session_plan = await _load_h1_context(db, execution)
        try:
            all_ok = await ConditionedExperimentRunner().regenerate_condition(
                db=db,
                execution_db_id=execution.id,
                execution_id=execution.execution_id,
                experiment_id=experiment.experiment_id,
                lesson_id=plan_version_id,
                plan_version_id=plan_version_id,
                session_plan=session_plan,
                study_config=PILOT_ONE_LESSON_CONFIG,
                condition_code=ConditionCode(condition_code),
            )
        except Exception:  # noqa: BLE001 - re-failure must leave the run retryable
            await db.rollback()
            logger.exception("condition retry failed: %s %s", execution_id, condition_code)
            return
        if all_ok:
            refreshed = (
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
            if refreshed is not None:
                refreshed.status = ExecutionStatus.SUCCEEDED
                refreshed.error_message = None
                refreshed.error_category = None
                await db.commit()


# acks_late + reject_on_worker_lost: ack only AFTER the task finishes, and requeue if the
# worker dies mid-run, so a crash/deploy redelivers the task instead of stranding the
# execution at RUNNING forever. Safe because both are re-entrant: run_conditioned_execution
# clears + re-claims at start (_claim_execution), and retry_condition_run's regenerate_condition
# deletes+reinserts the condition idempotently. (Per-task, NOT global: the synthetic tasks
# append non-idempotent ratings and must not blindly redeliver.)
@celery_app.task(name="experiments.retry_condition_run", acks_late=True, reject_on_worker_lost=True)
def retry_condition_run(execution_id: str, condition_code: str) -> None:
    """Celery entrypoint for a single-condition retry."""
    reset_litellm_logging_worker()
    run_in_worker(retry_condition_async(execution_id, condition_code))


@celery_app.task(
    name="experiments.run_conditioned_execution", acks_late=True, reject_on_worker_lost=True
)
def run_conditioned_execution(execution_id: str) -> None:
    """Celery entrypoint — runs the async core in the worker."""
    reset_litellm_logging_worker()
    run_in_worker(run_conditioned_execution_async(execution_id))
