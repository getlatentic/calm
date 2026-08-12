"""Prepare and run one complete H2 experiment.

H2 starts from the teacher-approved C4 base pack, so its precondition is a human
gate rather than a generation. Selecting the focal learners writes their
focal-case rows, which is why the input transaction is committed before
generation — minutes of model calls must not hold it open.
"""

from __future__ import annotations

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.c4_governance_service import (
    C4GovernanceApplicationService,
)
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.focal_case_records import (
    RecordedFocalCase,
    record_focal_cases,
)
from app.domains.experiments.application.focal_learner_selection import select_focal_learners
from app.domains.experiments.application.learner_state_mapper import (
    to_session_signals,
    to_spec_objective_state,
)
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.infrastructure.lesson_sources import resolve_lesson_sources
from app.domains.experiments.study_pack.workflow.deps import build_h2_experiment
from app.domains.experiments.study_pack.workflow.h2.execution import (
    ApprovedBasePack,
    FocalLearner,
    H2ExperimentInput,
)
from app.domains.experiments.study_pack.workflow.h2.outcomes import H2Complete
from app.domains.experiments.study_pack.workflow.progress import ProgressSink, watch_generation
from app.domains.experiments.study_pack.workflow.run import ExperimentRun, LessonUnderStudy
from app.shared.session_plan_view import SessionPlanView


async def run_h2_execution(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
    on_progress: ProgressSink | None = None,
) -> H2Complete:
    """Close the input transaction, then run the prepared H2 experiment."""
    experiment = await load_h2_experiment(db=db, execution=execution)
    await db.commit()
    with watch_generation(on_progress, total=len(experiment.learners)):
        return await build_h2_experiment().run(experiment=experiment)


async def load_h2_experiment(
    *,
    db: AsyncSession,
    execution: ExperimentExecution,
) -> H2ExperimentInput:
    """Load the lesson, the teacher-approved base pack, and every focal learner."""
    repository = ExperimentRepository()
    experiment = await repository.get_experiment_by_db_id(db, execution.experiment_db_id)
    if experiment is None:
        raise ExperimentApplicationError(404, "experiment_not_found")
    if experiment.plan_version_id is None:
        raise ExperimentApplicationError(409, "experiment_plan_not_authored")
    plan_version = await repository.get_plan_version(db, experiment.plan_version_id)
    if plan_version is None:
        raise ExperimentApplicationError(404, "plan_version_not_found")
    try:
        session_plan = SessionPlanView.model_validate(plan_version.session_plan)
    except ValidationError as exc:
        raise ExperimentApplicationError(409, "plan_version_session_plan_missing") from exc

    # Raises h2_requires_approved_c4_base until the teacher approves C4 — H2's precondition.
    base_sections, base_pack_id = await C4GovernanceApplicationService(repository).approved_c4_base(
        db=db,
        experiment=experiment,
    )
    focal_cases = await record_focal_cases(
        db=db,
        repository=repository,
        execution=execution,
        experiment=experiment,
        learners=await select_focal_learners(
            db=db,
            repository=repository,
            experiment=experiment,
        ),
    )
    return H2ExperimentInput(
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
        base_pack=ApprovedBasePack(pack_id=base_pack_id, sections=base_sections),
        learners=tuple(_focal_learner(case) for case in focal_cases),
    )


def _focal_learner(case: RecordedFocalCase) -> FocalLearner:
    """Project one recorded focal case into what the H2 workflow personalises against."""
    return FocalLearner(
        focal_learner_id=case.learner.student_id,
        focal_case_db_id=case.focal_case.id,
        learner_states={
            objective.lesson_objective_id: to_spec_objective_state(objective)
            for objective in case.state.objective_states
        },
        session_signals=to_session_signals(case.state),
    )
