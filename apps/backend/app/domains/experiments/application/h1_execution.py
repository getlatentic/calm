"""Prepare and run one complete H1 experiment."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.types import ConditionedInputsMissingError
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.conditions.study_design import StudyDesignConfig
from app.domains.experiments.study_pack.infrastructure.lesson_sources import (
    resolve_lesson_sources,
)
from app.domains.experiments.study_pack.workflow.deps import build_h1_experiment
from app.domains.experiments.study_pack.workflow.h1.execution import H1ExperimentInput
from app.domains.experiments.study_pack.workflow.h1.outcomes import H1Verdict
from app.domains.experiments.study_pack.workflow.progress import ProgressSink, watch_generation
from app.domains.experiments.study_pack.workflow.run import ExperimentRun, LessonUnderStudy
from app.shared.session_plan_view import SessionPlanView


async def load_h1_experiment(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    study_config: StudyDesignConfig,
) -> H1ExperimentInput:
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

    return H1ExperimentInput(
        run=ExperimentRun(
            execution_db_id=execution.id,
            execution_id=execution.execution_id,
            experiment_id=experiment.experiment_id,
            plan_version_id=experiment.plan_version_id,
        ),
        lesson=LessonUnderStudy(
            session_plan=session_plan,
            sources=await resolve_lesson_sources(db, session_plan),
        ),
        design=study_config,
    )


async def run_h1_execution(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    study_config: StudyDesignConfig,
    on_progress: ProgressSink | None = None,
) -> H1Verdict:
    """Close the input transaction, then run the prepared H1 experiment."""
    experiment = await load_h1_experiment(
        db=db,
        execution=execution,
        study_config=study_config,
    )
    await db.commit()
    with watch_generation(on_progress, total=len(experiment.design.conditions_to_generate())):
        return await build_h1_experiment().run(experiment=experiment)
