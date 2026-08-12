"""Retry one failed H1 condition under the execution lock."""

import logging
import uuid
from collections.abc import Sequence
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.application.h1_execution import load_h1_context
from app.domains.experiments.domain.types import (
    ConditionCode,
    ConditionRunStatus,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.infrastructure.models import (
    ExperimentConditionRun,
    ExperimentExecution,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.condition_runs.records import CompletedConditionRun
from app.domains.experiments.study_pack.conditions.profiles import profile_for
from app.domains.experiments.study_pack.conditions.study_design import (
    PILOT_ONE_LESSON_CONFIG,
    StudyDesignConfig,
)
from app.domains.experiments.study_pack.infrastructure.sqlalchemy_condition_runs import (
    SqlAlchemyConditionRuns,
)
from app.domains.experiments.study_pack.request.sources import LessonSources
from app.domains.experiments.study_pack.workflow.deps import build_live_study_pack_operations
from app.domains.experiments.study_pack.workflow.h1.condition_pack import GenerateConditionPack
from app.domains.replay.application.recorder import replay_context
from app.shared.session_plan_view import SessionPlanView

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
        execution = await ExperimentRepository().get_execution_for_update(db, execution_id)
        if execution is None:
            logger.warning("retry: execution not found: %s", execution_id)
            return

        context = await load_h1_context(
            db=db,
            execution=execution,
            study_config=PILOT_ONE_LESSON_CONFIG,
        )
        try:
            all_ok = await regenerate_failed_condition(
                db=db,
                execution_db_id=context.execution_db_id,
                execution_id=context.execution_id,
                experiment_id=context.experiment_id,
                lesson_id=context.lesson_id,
                plan_version_id=context.plan_version_id,
                session_plan=context.session_plan,
                sources=context.sources,
                study_config=context.study_config,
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
    execution_db_id: uuid.UUID,
    execution_id: str,
    experiment_id: str,
    lesson_id: str,
    plan_version_id: str,
    session_plan: SessionPlanView,
    sources: LessonSources,
    study_config: StudyDesignConfig,
    condition_code: ConditionCode,
    generator: GenerateConditionPack | None = None,
    condition_runs: FailedConditionRunRecovery | None = None,
) -> bool:
    """Replace one failed H1 condition and every condition that forks its generation."""
    runs = condition_runs or SqlAlchemyConditionRuns()
    target = await runs.find(
        db=db,
        execution_db_id=execution_db_id,
        condition_code=condition_code,
    )
    if target is not None and target.status != ConditionRunStatus.FAILED:
        return not await runs.has_failures(db=db, execution_db_id=execution_db_id)

    target_profile = profile_for(Hypothesis.H1, condition_code)
    generation_source = target_profile.reuses_generation_from or condition_code
    generation_profile = profile_for(Hypothesis.H1, generation_source)
    operation = generator or build_live_study_pack_operations().condition_packs
    with replay_context(
        kind="experiment_condition",
        correlation_id=execution_id,
        experiment_id=experiment_id,
        plan_version_id=plan_version_id,
        hypothesis=Hypothesis.H1.value,
        condition_code=generation_source.value,
    ):
        result = await operation.generate(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            profile=generation_profile,
            sources=sources,
        )

    configured_conditions = study_config.h1_conditions
    family = [
        code
        for code in configured_conditions
        if (profile_for(Hypothesis.H1, code).reuses_generation_from or code) == generation_source
    ]
    await runs.replace_family(
        db=db,
        execution_db_id=execution_db_id,
        condition_codes=family,
        records=[
            CompletedConditionRun(
                execution_db_id=execution_db_id,
                hypothesis=Hypothesis.H1,
                condition_code=code,
                profile=profile_for(Hypothesis.H1, code),
                result=result,
                plan_version_id=plan_version_id,
                scope=ArtefactScope.CLASS_LEVEL,
                student_id=None,
                focal_case_db_id=None,
            )
            for code in family
        ],
    )
    await db.commit()
    return not await runs.has_failures(db=db, execution_db_id=execution_db_id)
