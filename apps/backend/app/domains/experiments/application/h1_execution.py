"""Prepare and run one complete H1 experiment."""

from collections.abc import Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.types import ConditionedInputsMissingError
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.conditions.study_design import StudyDesignConfig
from app.domains.experiments.study_pack.infrastructure.lesson_sources import (
    resolve_lesson_sources,
)
from app.domains.experiments.study_pack.workflow.deps import build_h1_experiment
from app.domains.experiments.study_pack.workflow.h1.execution import (
    H1ExecutionContext,
    H1ExperimentInput,
)
from app.domains.experiments.study_pack.workflow.h1.outcomes import H1Outcome
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView


async def load_h1_context(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    study_config: StudyDesignConfig,
) -> H1ExecutionContext:
    """Load and validate the frozen experiment inputs required by H1."""
    repository = ExperimentRepository()
    experiment = await repository.get_experiment_by_db_id(db, execution.experiment_db_id)
    if experiment is None or experiment.plan_version_id is None:
        raise ConditionedInputsMissingError("conditioned_execution_inputs_missing")

    plan_version = await repository.get_plan_version(db, experiment.plan_version_id)
    if plan_version is None or plan_version.session_plan is None:
        raise ConditionedInputsMissingError("conditioned_execution_inputs_missing")
    try:
        session_plan = SessionPlanView.model_validate(plan_version.session_plan)
    except Exception as exc:
        raise ConditionedInputsMissingError("conditioned_execution_inputs_missing") from exc

    return H1ExecutionContext(
        execution_db_id=execution.id,
        execution_id=execution.execution_id,
        experiment_id=experiment.experiment_id,
        lesson_id=experiment.plan_version_id,
        plan_version_id=experiment.plan_version_id,
        session_plan=session_plan,
        sources=await resolve_lesson_sources(db, session_plan),
        study_config=study_config,
    )


async def run_h1_execution(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    study_config: StudyDesignConfig,
    on_progress: Callable[[JsonObject], None] | None = None,
) -> H1Outcome:
    """Close the input transaction, then run the prepared H1 experiment."""
    context = await load_h1_context(
        db=db,
        execution=execution,
        study_config=study_config,
    )
    await db.commit()
    return await build_h1_experiment().run(
        experiment_input=H1ExperimentInput(
            execution=context,
            on_progress=on_progress,
        )
    )
