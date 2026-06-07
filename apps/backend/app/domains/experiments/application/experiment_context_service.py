"""Experiment context + workspace/lesson/focal-learner reads.

Owns the read-side of the experiments domain — the dashboard's "what does this
experiment relate to?" lookups: workspace catalogue, the lessons a workspace
can run, the approved plan versions per lesson, the focal-learner candidates
(and the subset the teacher has selected), and the composite
``ExperimentContext`` DTO that bundles workspace + plan-version + lesson_plan +
derived counts + readiness flags.

Distinct from CRUD/lifecycle (main service), execution (Celery dispatch + H2
run), results summary, C4 governance, and packet export. Depends only on
``ExperimentRepositoryPort`` + ``experiment_naming`` (pure formatters).
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.experiments.application import experiment_naming
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.lookups import (
    plan_version_record_or_error,
    resolve_lesson_period,
    workspace_or_error,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.models import Experiment
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learners.models import LearnerProfile
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace
from app.shared.session_plan_view import SessionPlanView


@dataclass(frozen=True)
class ExperimentLessonCandidate:
    """A lesson the workspace can run + its approved plan versions."""

    lesson_period: LessonPeriod
    approved_versions: list[tuple[PlanVersion, LessonPlan]]


@dataclass(frozen=True)
class ExperimentFocalLearnerCandidate:
    """A learner the teacher may pick for H2 personalisation + their latest diagnostic."""

    learner: LearnerProfile
    diagnostic: ExitTicketSubmission | None


@dataclass(frozen=True)
class ExperimentContext:
    """Composite read-DTO bundling everything the dashboard needs about one experiment."""

    workspace: TeacherWorkspace
    plan_version: PlanVersion
    lesson_plan: LessonPlan
    lesson_period: LessonPeriod | None
    workspace_name: str
    lesson_title: str | None
    lesson_subtitle: str | None
    baseline_version_label: str
    learner_count: int
    diagnostic_count: int
    base_pack_ready: bool
    base_pack_approved: bool

    @classmethod
    def from_loaded(
        cls,
        *,
        workspace: TeacherWorkspace,
        plan_version: PlanVersion,
        lesson_plan: LessonPlan,
        lesson_period: LessonPeriod | None,
        learner_count: int,
        diagnostic_count: int,
        base_pack_ready: bool,
        base_pack_approved: bool,
    ) -> ExperimentContext:
        """Construct from raw loaded rows; derives ``workspace_name`` / title / subtitle.

        Single source of truth for the lesson_title vs lesson_subtitle
        precedence + the workspace-name + baseline-version-label naming.
        Shared by the single-experiment ``get_experiment_context`` path
        and the LIST-side prefetch assembler in
        ``experiment_list_prefetch``.
        """
        session_plan = SessionPlanView.model_validate(plan_version.session_plan or {})
        lesson_title = session_plan.title or lesson_plan.title
        lesson_subtitle = session_plan.subtopic or (
            lesson_period.subtopic.title
            if lesson_period is not None and lesson_period.subtopic is not None
            else None
        )
        if lesson_subtitle == lesson_title:
            lesson_subtitle = None
        return cls(
            workspace=workspace,
            plan_version=plan_version,
            lesson_plan=lesson_plan,
            lesson_period=lesson_period,
            workspace_name=experiment_naming.workspace_name(workspace),
            lesson_title=lesson_title,
            lesson_subtitle=lesson_subtitle,
            baseline_version_label=experiment_naming.baseline_version_label(plan_version),
            learner_count=learner_count,
            diagnostic_count=diagnostic_count,
            base_pack_ready=base_pack_ready,
            base_pack_approved=base_pack_approved,
        )


class ExperimentContextApplicationService:
    """Own the read-side context lookups for the experiments domain."""

    def __init__(self, repository: ExperimentRepositoryPort | None = None) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()

    async def list_workspace_options(
        self,
        *,
        db: AsyncSession,
        school_id: UUID | None = None,
    ) -> list[TeacherWorkspace]:
        """List teacher workspaces flagged for researcher access (optionally scoped to a school)."""
        return list(await self.repository.list_researcher_workspaces(db, school_id=school_id))

    async def list_workspace_lessons(
        self,
        *,
        db: AsyncSession,
        workspace_id: UUID,
    ) -> list[ExperimentLessonCandidate]:
        """Lessons the workspace can run, each with its approved plan versions."""
        workspace = await workspace_or_error(self.repository, db, workspace_id)
        if workspace.term_class_subject is None:
            raise ExperimentApplicationError(409, "workspace_term_class_subject_missing")

        lessons = await self.repository.list_lessons_for_term_class_subject(
            db, term_class_subject_id=workspace.term_class_subject.id
        )
        # Batched: one query for ALL approved plan-versions across the lessons (was N+1).
        all_approved_versions = (
            await self.repository.list_approved_plan_versions_for_lesson_periods(
                db, lesson_period_ids=[lesson.id for lesson in lessons]
            )
        )
        # Re-group in memory by lesson_period_id while preserving the original
        # per-lesson ordering (approved_at desc, then created_at desc).
        versions_by_lesson: dict[UUID, list[tuple[PlanVersion, LessonPlan]]] = {}
        for plan_version, lesson_plan in all_approved_versions:
            versions_by_lesson.setdefault(lesson_plan.lesson_period_id, []).append(
                (plan_version, lesson_plan)
            )
        return [
            ExperimentLessonCandidate(
                lesson_period=lesson,
                approved_versions=versions_by_lesson.get(lesson.id, []),
            )
            for lesson in lessons
        ]

    async def list_approved_versions_for_workspace_lesson(
        self,
        *,
        db: AsyncSession,
        workspace_id: UUID,
        lesson_period_id: UUID,
    ) -> list[tuple[PlanVersion, LessonPlan, LessonPeriod]]:
        """Approved plan versions for a specific lesson within a workspace (membership-checked)."""
        workspace = await workspace_or_error(self.repository, db, workspace_id)
        lesson_period = await self.repository.get_lesson_period(db, lesson_period_id)
        if lesson_period is None or lesson_period.scheme_of_work is None:
            raise ExperimentApplicationError(404, "lesson_period_not_found")
        if (
            workspace.term_class_subject is None
            or lesson_period.scheme_of_work.term_class_subject_id != workspace.term_class_subject.id
        ):
            raise ExperimentApplicationError(409, "lesson_not_in_workspace")

        approved_versions = await self.repository.list_approved_plan_versions_for_session(
            db, lesson_period_id=lesson_period.id
        )
        return [
            (plan_version, lesson_plan, lesson_period)
            for plan_version, lesson_plan in approved_versions
        ]

    async def get_experiment_context(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> ExperimentContext:
        """Assemble the composite ``ExperimentContext`` DTO for the dashboard."""
        workspace = await workspace_or_error(self.repository, db, experiment.teacher_workspace_id)
        plan_version, lesson_plan = await plan_version_record_or_error(
            self.repository, db, experiment.plan_version_id
        )
        lesson_period = await resolve_lesson_period(
            self.repository, db, lesson_plan.lesson_period_id
        )
        learner_count = 0
        diagnostic_count = 0
        if workspace.term_class_subject is not None:
            learner_count = await self.repository.count_learners_for_class(
                db, class_id=workspace.term_class_subject.class_id
            )
            diagnostic_count = await self.repository.count_diagnostics_for_class_plan(
                db,
                class_id=workspace.term_class_subject.class_id,
                plan_version_id=experiment.plan_version_id,
            )
        base_pack_ready = (
            await self.repository.get_latest_class_level_artefact(
                db, plan_version_id=experiment.plan_version_id
            )
            is not None
        )
        base_pack_approved = (
            await self.repository.get_latest_class_level_artefact(
                db,
                plan_version_id=experiment.plan_version_id,
                approved_only=True,
            )
            is not None
        )
        return ExperimentContext.from_loaded(
            workspace=workspace,
            plan_version=plan_version,
            lesson_plan=lesson_plan,
            lesson_period=lesson_period,
            learner_count=learner_count,
            diagnostic_count=diagnostic_count,
            base_pack_ready=base_pack_ready,
            base_pack_approved=base_pack_approved,
        )

    async def list_focal_learner_candidates(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> list[ExperimentFocalLearnerCandidate]:
        """Every learner in the workspace's class paired with their latest diagnostic."""
        context = await self.get_experiment_context(db=db, experiment=experiment)
        if context.workspace.term_class_subject is None:
            return []

        learners = await self.repository.list_all_learners_for_class(
            db, class_id=context.workspace.term_class_subject.class_id
        )
        # Batched: one query for the latest diagnostic per student (was N+1).
        diagnostic_by_student = await self.repository.latest_diagnostic_per_student(
            db,
            student_ids=[learner.student_id for learner in learners],
            plan_version_id=experiment.plan_version_id,
        )
        return [
            ExperimentFocalLearnerCandidate(
                learner=learner,
                diagnostic=diagnostic_by_student.get(learner.student_id),
            )
            for learner in learners
        ]

    async def list_selected_focal_learner_candidates(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> list[ExperimentFocalLearnerCandidate]:
        """Return the subset of focal-learner candidates the teacher has selected (in order)."""
        selected_ids = list(experiment.focal_learner_ids or [])
        if not selected_ids:
            return []

        candidate_map = {
            candidate.learner.student_id: candidate
            for candidate in await self.list_focal_learner_candidates(db=db, experiment=experiment)
        }
        return [
            candidate_map[learner_id] for learner_id in selected_ids if learner_id in candidate_map
        ]
