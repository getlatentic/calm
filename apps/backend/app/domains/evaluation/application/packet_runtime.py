"""Shared packet runtime: resolve a packet's execution / experiment / session-plan.

context and the rater / packet lookups, used by both the packet-detail view and
the rating-write path.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.ports import EvaluationRepositoryPort

# WeasyPrint is the active renderer for the expert rater packs (HTML/CSS -> PDF):
# it renders reading-note / excerpt markdown natively and carries full Unicode, so
# no ``■`` missing-glyph boxes. The reportlab modules (``audit_pack_pdf``,
# ``h1_worksheet_pdf``) are kept in place as a fallback; ``H1_MAJOR_ISSUE_FLAGS``
# still lives in (and is imported from) ``h1_worksheet_pdf`` as its source of truth.
from app.domains.evaluation.infrastructure.models import (
    EvaluationPacket,
    EvaluationRater,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContext,
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.auth import Actor
from app.shared.session_plan_view import SessionPlanView

if TYPE_CHECKING:
    from app.domains.experiments.infrastructure.models import (
        ExperimentConditionRun,
        ExperimentExecution,
        ExperimentFocalCase,
    )

# Rater rubrics per the Final Evaluation Protocol (§6). H1 = 4 pack-level dimensions;
# H2 = 5 section-level dimensions. All scored 1-5. Textbook factual fidelity / source
# support are deliberately NOT H1 dimensions — they are checked in the separate


@dataclass(frozen=True)
class PacketRuntimeContext:
    execution: ExperimentExecution
    experiment_context: ExperimentContext
    session_plan: SessionPlanView
    condition_runs: list[ExperimentConditionRun]
    run_by_id: dict[str, ExperimentConditionRun]
    focal_case_by_id: dict[str, ExperimentFocalCase]


class PacketRuntime:
    def __init__(
        self,
        repository: EvaluationRepositoryPort | None = None,
        experiment_repository: ExperimentRepositoryPort | None = None,
        experiment_context_service: ExperimentContextApplicationService | None = None,
    ) -> None:
        self.repository = repository or EvaluationRepository()
        self.experiment_repository = experiment_repository or ExperimentRepository()
        self.experiment_context_service = (
            experiment_context_service or ExperimentContextApplicationService()
        )

    async def load_packet_runtime(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
    ) -> PacketRuntimeContext:
        execution = await self.experiment_repository.get_execution_by_db_id(
            db,
            packet.execution_db_id,
        )
        if execution is None:
            raise EvaluationApplicationError(404, "execution_not_found")
        experiment = await self.experiment_repository.get_experiment_by_db_id(
            db,
            execution.experiment_db_id,
        )
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        experiment_context = await self.experiment_context_service.get_experiment_context(
            db=db,
            experiment=experiment,
        )
        if experiment_context.plan_version is None:
            raise EvaluationApplicationError(409, "experiment_plan_not_authored")
        session_plan = SessionPlanView.model_validate(
            experiment_context.plan_version.session_plan or {}
        )
        condition_runs = await self.experiment_repository.list_condition_runs(db, execution.id)
        focal_cases = await self.experiment_repository.list_focal_cases(db, execution.id)
        return PacketRuntimeContext(
            execution=execution,
            experiment_context=experiment_context,
            session_plan=session_plan,
            condition_runs=condition_runs,
            run_by_id={
                run.experiment_condition_run_id: run
                for run in condition_runs
                if run.experiment_condition_run_id
            },
            focal_case_by_id={
                focal_case.experiment_focal_case_id: focal_case
                for focal_case in focal_cases
                if focal_case.experiment_focal_case_id
            },
        )

    async def rater_or_error(
        self,
        *,
        db: AsyncSession,
        rater_id: str,
    ) -> EvaluationRater:
        rater = await self.repository.get_rater(db=db, rater_id=rater_id)
        if rater is None:
            raise EvaluationApplicationError(404, "rater_not_found")
        return rater

    async def rater_for_actor_or_error(
        self,
        *,
        db: AsyncSession,
        actor: Actor,
    ) -> EvaluationRater:
        """Resolve the authenticated caller to their ``EvaluationRater`` row.

        The caller must have either a ``rater`` user identity bound to a rater
        row, OR be a research-manager (who acts on behalf of any rater during
        offline import / debugging — only one such identity in the live DB).
        """
        if actor.teacher_id is None:
            raise EvaluationApplicationError(401, "not_authenticated")
        rater = await self.repository.get_rater_by_user_id(db=db, user_id=actor.teacher_id)
        if rater is None:
            raise EvaluationApplicationError(
                403, "no_rater_identity_bound_to_this_user"
            )
        return rater

    async def packet_or_error(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
    ) -> EvaluationPacket:
        packet = await self.repository.get_packet(
            db,
            evaluation_packet_id=evaluation_packet_id,
        )
        if packet is None:
            raise EvaluationApplicationError(404, "evaluation_packet_not_found")
        return packet
