"""Prepare and run one complete H2 experiment.

H2 starts from the teacher-approved C4 base pack, so its precondition is a human
gate rather than a generation. Selecting the focal learners writes their
focal-case rows, which is why the transaction is committed before generation —
minutes of model calls must not hold it open.

Every precondition here fails as ``ConditionedInputsMissingError``: this path is
reached from the worker, so a failure is recorded on the execution row under the
INPUTS_MISSING category, not answered to an HTTP caller.
"""

from __future__ import annotations

from dataclasses import dataclass

from pydantic import ValidationError

from app.domains.experiments.application.c4_governance_service import approved_c4_base
from app.domains.experiments.application.focal_case_records import (
    RecordedFocalCase,
    record_focal_cases,
)
from app.domains.experiments.application.focal_learner_selection import select_focal_learners
from app.domains.experiments.application.learner_state_mapper import (
    to_session_signals,
    to_spec_objective_state,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.application.store import ExperimentStore
from app.domains.experiments.domain.types import ConditionedInputsMissingError
from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution
from app.domains.experiments.study_pack.request.lesson_sources import resolve_lesson_sources
from app.domains.experiments.study_pack.workflow.h2.execution import (
    ApprovedBasePack,
    FocalLearner,
    H2ExperimentInput,
)
from app.domains.experiments.study_pack.workflow.h2.experiment import H2Experiment
from app.domains.experiments.study_pack.workflow.h2.outcomes import H2Complete
from app.domains.experiments.study_pack.workflow.progress import ProgressSink, watch_generation
from app.domains.experiments.study_pack.workflow.run import ExperimentRun, LessonUnderStudy
from app.domains.expert_content.application.excerpts_port import ExcerptsPort
from app.shared.session_plan_view import SessionPlanView


@dataclass(frozen=True)
class H2Inputs:
    """The frozen records an H2 execution is entitled to run against."""

    experiment: Experiment
    plan_version_id: str
    session_plan: SessionPlanView


async def run_h2_execution(
    *,
    store: ExperimentStore,
    excerpts: ExcerptsPort,
    execution: ExperimentExecution,
    runner: H2Experiment,
    on_progress: ProgressSink | None = None,
) -> H2Complete:
    """Check the gate, record the focal cases, commit, then generate."""
    experiments = store.experiments
    inputs = await validated_h2_inputs(experiments=experiments, execution=execution)
    base_pack = await approved_c4_base(experiments=experiments, experiment=inputs.experiment)

    learners = await select_focal_learners(experiments=experiments, experiment=inputs.experiment)
    focal_cases = await record_focal_cases(
        experiments=experiments,
        execution=execution,
        experiment=inputs.experiment,
        learners=learners,
    )
    experiment = await load_h2_experiment(
        excerpts=excerpts,
        execution=execution,
        inputs=inputs,
        base_pack=base_pack,
        focal_cases=focal_cases,
    )
    await store.commit()

    with watch_generation(on_progress, total=len(experiment.learners)):
        return await runner.run(experiment=experiment)


async def validated_h2_inputs(
    *,
    experiments: ExperimentRepositoryPort,
    execution: ExperimentExecution,
) -> H2Inputs:
    """The experiment and the frozen plan it studies, or why neither is usable."""
    experiment = await experiments.get_experiment_by_db_id(execution.experiment_db_id)
    if experiment is None:
        raise ConditionedInputsMissingError("experiment_not_found")
    if experiment.plan_version_id is None:
        raise ConditionedInputsMissingError("experiment_plan_not_authored")
    plan_version = await experiments.get_plan_version(experiment.plan_version_id)
    if plan_version is None:
        raise ConditionedInputsMissingError("plan_version_not_found")
    try:
        session_plan = SessionPlanView.model_validate(plan_version.session_plan)
    except ValidationError as exc:
        raise ConditionedInputsMissingError("plan_version_session_plan_missing") from exc
    return H2Inputs(
        experiment=experiment,
        plan_version_id=experiment.plan_version_id,
        session_plan=session_plan,
    )


async def load_h2_experiment(
    *,
    excerpts: ExcerptsPort,
    execution: ExperimentExecution,
    inputs: H2Inputs,
    base_pack: ApprovedBasePack,
    focal_cases: tuple[RecordedFocalCase, ...],
) -> H2ExperimentInput:
    """Assemble what the H2 workflow runs against, resolving the lesson's sources."""
    return H2ExperimentInput(
        run=ExperimentRun(
            execution_db_id=execution.id,
            execution_id=execution.execution_id,
            experiment_id=inputs.experiment.experiment_id,
            plan_version_id=inputs.plan_version_id,
        ),
        lesson=LessonUnderStudy(
            session_plan=inputs.session_plan,
            sources=await resolve_lesson_sources(excerpts, inputs.session_plan),
        ),
        base_pack=base_pack,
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
