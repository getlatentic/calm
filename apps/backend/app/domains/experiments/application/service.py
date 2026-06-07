from __future__ import annotations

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
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain import (
    ExperimentLifecycleStatus,
    FocalCaseType,
    Hypothesis,
)
from app.domains.experiments.infrastructure.models import (
    Experiment,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learner_state import LearnerStateService
from app.domains.teaching.models import TeacherWorkspace
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.time import utc_now


def _stripped_text_or_none(value: object) -> str | None:
    """Return ``value`` stripped + non-empty, or ``None`` otherwise.

    Local replacement for the retired ``json_coerce.as_text``.
    """
    if not isinstance(value, str):
        return None
    stripped = value.strip()
    return stripped or None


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
        return await self.repository.save_experiment(db, experiment)

    async def list_experiments(
        self,
        *,
        db: AsyncSession,
        school_id: UUID | None,
        teacher_id: UUID | None,
        workspace_id: UUID | None,
        plan_version_id: str | None,
        experiment_code: str | None,
        hypothesis: Hypothesis | None,
        status: str | None,
        limit: int,
    ) -> list[Experiment]:
        experiments = await self.repository.list_experiments(
            db,
            teacher_id=teacher_id,
            workspace_id=workspace_id,
            plan_version_id=plan_version_id,
            experiment_code=experiment_code,
            hypothesis=hypothesis.value if hypothesis else None,
            status=status,
            limit=limit,
        )
        if school_id is None:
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
            if school is not None and school.id == school_id:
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

        raw_session_plan = plan_version.session_plan
        session_plan = raw_session_plan if isinstance(raw_session_plan, dict) else {}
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
            _stripped_text_or_none(session_plan.get("subject")) not in {None, subject_name}
            or _stripped_text_or_none(session_plan.get("grade")) not in {None, grade_level}
            or _stripped_text_or_none(session_plan.get("term")) not in {None, term}
        ):
            raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")
