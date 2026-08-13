"""Retry one failed H1 condition under the execution lock."""

import logging
from collections.abc import Callable
from contextlib import AbstractAsyncContextManager
from typing import Protocol

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.application.condition_recovery import FailedConditionRunRecovery
from app.domains.experiments.application.h1_execution import load_h1_experiment
from app.domains.experiments.application.store import ExperimentStore
from app.domains.experiments.domain.types import (
    ConditionCode,
    ConditionRunStatus,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.infrastructure.execution_context import (
    ConditionRetryContext,
    open_condition_retry_context,
)
from app.domains.experiments.study_pack.condition_runs.records import CompletedConditionRun
from app.domains.experiments.study_pack.conditions.profiles import profile_for
from app.domains.experiments.study_pack.conditions.study_design import (
    PILOT_ONE_LESSON_CONFIG,
)
from app.domains.experiments.study_pack.workflow.deps import build_condition_pack_generator
from app.domains.experiments.study_pack.workflow.h1.condition_pack import GenerateConditionPack
from app.domains.experiments.study_pack.workflow.h1.execution import H1ExperimentInput
from app.domains.replay.application.recorder import replay_context

logger = logging.getLogger(__name__)


class ConditionRetryContextFactory(Protocol):
    """Open a retry's collaborators; nothing is written unless someone commits."""

    def __call__(self) -> AbstractAsyncContextManager[ConditionRetryContext]: ...


async def retry_failed_condition(
    execution_id: str,
    condition_code: str,
    contexts: ConditionRetryContextFactory = open_condition_retry_context,
) -> None:
    """Regenerate one failed condition and complete the execution when all recover."""
    async with contexts() as context:
        execution = await context.store.experiments.get_execution_for_update(execution_id)
        if execution is None:
            logger.warning("retry: execution not found: %s", execution_id)
            return

        experiment = await load_h1_experiment(
            experiments=context.store.experiments,
            excerpts=context.excerpts,
            execution=execution,
            study_config=PILOT_ONE_LESSON_CONFIG,
        )
        try:
            all_ok = await regenerate_failed_condition(
                store=context.store,
                condition_runs=context.condition_runs,
                experiment=experiment,
                condition_code=ConditionCode(condition_code),
            )
        except Exception:  # noqa: BLE001 - a re-failure must remain retryable
            await context.store.rollback()
            logger.exception("condition retry failed: %s %s", execution_id, condition_code)
            return

        if not all_ok:
            return
        refreshed = await context.store.experiments.get_execution(execution_id)
        if refreshed is not None:
            refreshed.status = ExecutionStatus.SUCCEEDED
            refreshed.error_message = None
            refreshed.error_category = None
            await context.store.commit()


async def regenerate_failed_condition(
    *,
    store: ExperimentStore,
    condition_runs: FailedConditionRunRecovery,
    experiment: H1ExperimentInput,
    condition_code: ConditionCode,
    generator: Callable[[], GenerateConditionPack] = build_condition_pack_generator,
) -> bool:
    """Replace one failed H1 condition and every condition that forks its generation."""
    run = experiment.run
    target = await condition_runs.find(
        execution_db_id=run.execution_db_id,
        condition_code=condition_code,
    )
    if target is not None and target.status != ConditionRunStatus.FAILED:
        return not await condition_runs.has_failures(execution_db_id=run.execution_db_id)

    generated_by = profile_for(Hypothesis.H1, condition_code).generated_by
    with replay_context(
        kind="experiment_condition",
        correlation_id=run.execution_id,
        experiment_id=run.experiment_id,
        plan_version_id=run.plan_version_id,
        hypothesis=Hypothesis.H1.value,
        condition_code=generated_by.value,
    ):
        # Built here, not above: constructing a generator opens a language model, and
        # the early return above is reached without ever generating.
        result = await generator().generate(
            experiment_id=run.experiment_id,
            lesson_id=run.plan_version_id,
            session_plan=experiment.lesson.session_plan,
            profile=profile_for(Hypothesis.H1, generated_by),
            sources=experiment.lesson.sources,
        )

    family = [
        code
        for code in experiment.design.h1_conditions
        if profile_for(Hypothesis.H1, code).generated_by == generated_by
    ]
    await condition_runs.replace_family(
        execution_db_id=run.execution_db_id,
        condition_codes=family,
        records=[
            CompletedConditionRun(
                execution_db_id=run.execution_db_id,
                hypothesis=Hypothesis.H1,
                condition_code=code,
                profile=profile_for(Hypothesis.H1, code),
                result=result,
                plan_version_id=run.plan_version_id,
                scope=ArtefactScope.CLASS_LEVEL,
                student_id=None,
                focal_case_db_id=None,
            )
            for code in family
        ],
    )
    await store.commit()
    return not await condition_runs.has_failures(execution_db_id=run.execution_db_id)
