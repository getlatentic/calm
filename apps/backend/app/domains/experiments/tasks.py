"""Celery task: run a conditioned experiment execution via the spec pipeline.

H1 generation is multi-call and slow, so it runs in the background (the
``artefacts`` queue) exactly like the artefact build jobs. The async core is a
plain function so it can also be invoked directly in tests without a worker.
"""

from __future__ import annotations

import asyncio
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
from app.domains.experiments.study_pack.runner import ConditionedExperimentRunner  # noqa: E402
from app.domains.experiments.study_pack.study_design import (  # noqa: E402
    PILOT_ONE_LESSON_CONFIG,
    StudyDesignConfig,
)
from app.infra.celery_app import celery_app  # noqa: E402
from app.infra.litellm_worker import reset_litellm_logging_worker  # noqa: E402
from app.shared.session_plan_view import SessionPlanView  # noqa: E402

logger = logging.getLogger(__name__)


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
        execution = (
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
        if execution is None:
            logger.warning("conditioned execution not found: %s", execution_id)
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
            execution.status = ExecutionStatus.SUCCEEDED
            execution.error_message = None
            execution.error_category = None
            await db.commit()
        except Exception as exc:  # noqa: BLE001 - record failure on the execution
            logger.exception("conditioned execution failed: %s", execution_id)
            # CRITICAL: roll back the poisoned session before recording the
            # failure. After an IntegrityError (or any DB-level exception) the
            # session is in an autobegin-rolled-back state — flushing further
            # changes either no-ops or fails. Without this rollback the FAILED
            # status writes silently get dropped and the row stays in whatever
            # state it had when the exception fired (often `running`), which
            # masquerades as a "task succeeded" outcome to anyone watching the
            # row. Re-fetch the execution because rollback expunges identity-
            # map state for the inner failure.
            await db.rollback()
            failed_execution = (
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
            if failed_execution is not None:
                failed_execution.status = ExecutionStatus.FAILED
                failed_execution.error_message = str(exc)
                # Classify by exception type at the catch site, so the UI reads
                # a structured category rather than matching the raw message.
                failed_execution.error_category = classify_execution_error(exc).value
                await db.commit()
            on_progress({"type": "error", "phase": "generation", "message": "generation failed"})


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
        (
            await db.execute(
                select(PlanVersion).where(PlanVersion.version_id == plan_version_id)
            )
        )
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
        execution = (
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


@celery_app.task(name="experiments.retry_condition_run")
def retry_condition_run(execution_id: str, condition_code: str) -> None:
    """Celery entrypoint for a single-condition retry."""
    reset_litellm_logging_worker()
    asyncio.run(retry_condition_async(execution_id, condition_code))


@celery_app.task(name="experiments.run_conditioned_execution")
def run_conditioned_execution(execution_id: str) -> None:
    """Celery entrypoint — runs the async core in the worker."""
    reset_litellm_logging_worker()
    asyncio.run(run_conditioned_execution_async(execution_id))


async def generate_term_plans_async(
    workspace_id: str, approve: bool, lesson_period_id: str | None = None
) -> None:
    from app.domains.experiments.application.corpus_jobs import (
        generate_term_plans as run_generate_term_plans,
    )
    from app.domains.experiments.application.corpus_progress import publish_corpus_progress

    def on_progress(event: dict) -> None:
        publish_corpus_progress(workspace_id, event)

    async with AsyncSessionLocal() as db:
        try:
            await run_generate_term_plans(
                db,
                workspace_id=workspace_id,
                approve=approve,
                lesson_period_id=lesson_period_id,
                on_progress=on_progress,
            )
        except Exception:  # noqa: BLE001 - best-effort; never crash the worker
            logger.exception("plan generation failed: workspace=%s", workspace_id)
            on_progress({"type": "error", "phase": "plans", "message": "plan generation failed"})


@celery_app.task(name="experiments.generate_term_plans")
def generate_term_plans(
    workspace_id: str, approve: bool = True, lesson_period_id: str | None = None
) -> None:
    """Browser-triggered: generate (+ optionally approve) plans for a workspace.

    Acts on every lesson with no approved plan, or just ``lesson_period_id`` when
    given (the per-lesson "generate this plan" path).
    """
    reset_litellm_logging_worker()
    asyncio.run(generate_term_plans_async(workspace_id, approve, lesson_period_id))
