"""Retry one failed H1 condition under the execution lock."""

import logging
import uuid
from collections.abc import Sequence
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.application.h1_execution import load_h1_experiment
from app.domains.experiments.domain.types import (
    ConditionCode,
    ConditionRunStatus,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.infrastructure.execution_context import bind_execution_context
from app.domains.experiments.infrastructure.models import (
    ExperimentConditionRun,
    ExperimentExecution,
)
from app.domains.experiments.study_pack.condition_runs.records import CompletedConditionRun
from app.domains.experiments.study_pack.conditions.profiles import profile_for
from app.domains.experiments.study_pack.conditions.study_design import (
    PILOT_ONE_LESSON_CONFIG,
)
from app.domains.experiments.study_pack.infrastructure.sqlalchemy_condition_runs import (
    SqlAlchemyConditionRuns,
)
from app.domains.experiments.study_pack.workflow.deps import build_condition_pack_generator
from app.domains.experiments.study_pack.workflow.h1.condition_pack import GenerateConditionPack
from app.domains.experiments.study_pack.workflow.h1.execution import H1ExperimentInput
from app.domains.replay.application.recorder import replay_context

logger = logging.getLogger(__name__)


class FailedConditionRunRecovery(Protocol):
    """The stored-run operations required to retry one failed condition family."""

    async def find(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        condition_code: ConditionCode,
    ) -> ExperimentConditionRun | None: ...

    async def has_failures(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
    ) -> bool: ...

    async def replace_family(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        condition_codes: Sequence[ConditionCode],
        records: Sequence[CompletedConditionRun],
    ) -> None: ...


async def retry_failed_condition(execution_id: str, condition_code: str) -> None:
    """Regenerate one failed condition and complete the execution when all recover."""
    async with AsyncSessionLocal() as db:
        # The session is still named here: the condition-run recovery queries below
        # take one, unlike the repository this reads the execution through.
        context = bind_execution_context(db)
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
                db=db,
                experiment=experiment,
                condition_code=ConditionCode(condition_code),
            )
        except Exception:  # noqa: BLE001 - a re-failure must remain retryable
            await db.rollback()
            logger.exception("condition retry failed: %s %s", execution_id, condition_code)
            return

        if not all_ok:
            return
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


async def regenerate_failed_condition(
    *,
    db: AsyncSession,
    experiment: H1ExperimentInput,
    condition_code: ConditionCode,
    generator: GenerateConditionPack | None = None,
    condition_runs: FailedConditionRunRecovery | None = None,
) -> bool:
    """Replace one failed H1 condition and every condition that forks its generation."""
    run = experiment.run
    runs = condition_runs or SqlAlchemyConditionRuns()
    target = await runs.find(
        db=db,
        execution_db_id=run.execution_db_id,
        condition_code=condition_code,
    )
    if target is not None and target.status != ConditionRunStatus.FAILED:
        return not await runs.has_failures(db=db, execution_db_id=run.execution_db_id)

    generated_by = profile_for(Hypothesis.H1, condition_code).generated_by
    with replay_context(
        kind="experiment_condition",
        correlation_id=run.execution_id,
        experiment_id=run.experiment_id,
        plan_version_id=run.plan_version_id,
        hypothesis=Hypothesis.H1.value,
        condition_code=generated_by.value,
    ):
        result = await (generator or build_condition_pack_generator()).generate(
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
    await runs.replace_family(
        db=db,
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
    await db.commit()
    return not await runs.has_failures(db=db, execution_db_id=run.execution_db_id)
