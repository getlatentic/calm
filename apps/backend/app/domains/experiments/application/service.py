from __future__ import annotations

import logging
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    pass

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.experiments.application import experiment_naming, lookups
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain import (
    ExperimentLifecycleStatus,
    FocalCaseType,
)
from app.domains.experiments.infrastructure.models import (
    Experiment,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learner_state import LearnerStateService
from app.domains.teaching.models import TeacherWorkspace
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now

FOCAL_CASE_SEQUENCE: tuple[FocalCaseType, ...] = (
    FocalCaseType.REMEDIATE,
    FocalCaseType.REINFORCE,
    FocalCaseType.EXTEND,
    FocalCaseType.MIXED_OR_MISCONCEPTION,
)


class ExperimentApplicationService:
    def __init__(
        self,
        repository: ExperimentRepositoryPort | None = None,
        learner_state_service: LearnerStateService | None = None,
    ) -> None:
        self.repository = repository or ExperimentRepository()
        self.learner_state_service = learner_state_service or LearnerStateService()

    async def create_or_get_experiment(
        self,
        *,
        db: AsyncSession,
        teacher_workspace_id: UUID,
        plan_version_id: str,
    ) -> Experiment:
        workspace = await lookups.workspace_or_error(self.repository, db, teacher_workspace_id)
        plan_version, lesson_plan = await lookups.plan_version_record_or_error(
            self.repository, db, plan_version_id
        )
        if plan_version.status != PlanVersionStatus.APPROVED:
            raise ExperimentApplicationError(409, "plan_version_not_approved")
        await self._ensure_plan_matches_workspace(
            db=db,
            workspace=workspace,
            lesson_plan=lesson_plan,
            plan_version=plan_version,
        )

        existing = await self.repository.get_experiment_for_workspace_plan(
            db,
            teacher_workspace_id=teacher_workspace_id,
            plan_version_id=plan_version_id,
        )
        if existing is not None:
            return existing

        code_prefix = experiment_naming.experiment_code_prefix(workspace)
        sequence = await self.repository.next_experiment_code_sequence(
            db,
            code_prefix=code_prefix,
        )
        experiment = Experiment(
            experiment_id=new_public_id(PublicIdPrefix.EXPERIMENT),
            experiment_code=f"{code_prefix}-{sequence:03d}",
            teacher_workspace_id=teacher_workspace_id,
            plan_version_id=plan_version_id,
            focal_learner_ids=[],
        )
        saved = await self.repository.save_experiment(db, experiment)
        # The plan is already frozen (approval is required above), so H1's
        # curriculum-alignment conditions (C0–C4) generate automatically — the
        # researcher never presses a button in the happy path; a manual retry
        # only surfaces on technical failure.
        await self._auto_start_h1_generation(db, saved)
        return saved

    async def _auto_start_h1_generation(self, db: AsyncSession, experiment: Experiment) -> None:
        """Best-effort: kick off H1 (C0–C4) generation for a freshly-created experiment.

        Idempotent — the execution guard rejects a second in-flight or
        post-success run, so this never double-fires. Never blocks creation: a
        failure here is logged and the experiment is still returned (the lab page
        then offers a manual retry).
        """
        # Local import avoids an application-layer import cycle at module load.
        from app.domains.experiments.application.execution_service import (
            ExecutionApplicationService,
        )
        from app.domains.experiments.domain import Hypothesis

        try:
            await ExecutionApplicationService(
                self.repository, self.learner_state_service
            ).start_execution(
                db=db,
                experiment_id=experiment.experiment_id,
                hypothesis=Hypothesis.H1,
                runtime_snapshot={"trigger": "plan_frozen"},
                focal_case_count=1,
            )
        except Exception:  # noqa: BLE001 - auto-generation is best-effort, never blocks creation
            logging.getLogger(__name__).warning(
                "H1 auto-generation failed for %s", experiment.experiment_id, exc_info=True
            )

    async def list_experiments(
        self,
        *,
        db: AsyncSession,
        filters: ExperimentListFilters,
    ) -> list[Experiment]:
        experiments = await self.repository.list_experiments(db, filters=filters)
        if filters.school_id is None:
            return list(experiments)

        matching: list[Experiment] = []
        for experiment in experiments:
            workspace = await self.repository.get_workspace(db, experiment.teacher_workspace_id)
            school = (
                workspace.term_class_subject.classroom.school
                if workspace
                and workspace.term_class_subject
                and workspace.term_class_subject.classroom
                else None
            )
            if school is not None and school.id == filters.school_id:
                matching.append(experiment)
        return matching

    async def get_experiment(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> Experiment:
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        return experiment

    async def end_experiment(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        ended_by: str | None,
    ) -> Experiment:
        """Close a study (research-manager action): mark it ended + stamp who/when."""
        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        experiment.lifecycle_status = ExperimentLifecycleStatus.ENDED
        experiment.ended_at = utc_now()
        experiment.ended_by = ended_by
        return await self.repository.save_experiment(db, experiment)

    async def set_sandbox(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        is_sandbox: bool,
    ) -> Experiment:
        """Mark/unmark an experiment as a throwaway sandbox (never counts as real)."""
        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        experiment.is_sandbox = is_sandbox
        return await self.repository.save_experiment(db, experiment)

    async def update_focal_learners(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        learner_ids: list[str],
    ) -> Experiment:
        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        normalized_ids = list(dict.fromkeys(learner_ids))
        candidates = await ExperimentContextApplicationService(
            self.repository
        ).list_focal_learner_candidates(db=db, experiment=experiment)
        candidate_map = {candidate.learner.student_id: candidate for candidate in candidates}

        if not normalized_ids:
            raise ExperimentApplicationError(422, "focal_learners_required")
        for learner_id in normalized_ids:
            candidate = candidate_map.get(learner_id)
            if candidate is None:
                raise ExperimentApplicationError(409, "focal_learner_not_in_workspace_class")
            if candidate.diagnostic is None:
                raise ExperimentApplicationError(409, "focal_learner_evidence_missing")

        experiment.focal_learner_ids = normalized_ids
        return await self.repository.update_experiment(db, experiment)

    async def _ensure_plan_matches_workspace(
        self,
        *,
        db: AsyncSession,
        workspace: TeacherWorkspace,
        lesson_plan: LessonPlan,
        plan_version: PlanVersion,
    ) -> None:
        lesson_period = await lookups.resolve_lesson_period(
            self.repository, db, lesson_plan.lesson_period_id
        )
        if lesson_period is not None and lesson_period.scheme_of_work is not None:
            if (
                workspace.term_class_subject is None
                or lesson_period.scheme_of_work.term_class_subject_id
                != workspace.term_class_subject.id
            ):
                raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")
            return

        session_plan = SessionPlanView.model_validate(plan_version.session_plan or {})
        subject_name = (
            workspace.term_class_subject.course.subject.name
            if workspace.term_class_subject and workspace.term_class_subject.course
            else None
        )
        grade_level = (
            workspace.term_class_subject.course.grade_level.name
            if workspace.term_class_subject and workspace.term_class_subject.course
            else None
        )
        term = (
            workspace.term_class_subject.term if workspace.term_class_subject is not None else None
        )
        if (
            session_plan.subject not in {None, subject_name}
            or session_plan.grade not in {None, grade_level}
            or session_plan.term not in {None, term}
        ):
            raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")
