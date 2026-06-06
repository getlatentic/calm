from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    pass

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
from app.shared.json_coerce import as_object, as_text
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
        if plan_version.status != "approved":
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
            focal_learner_ids_json=[],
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
        experiment.lifecycle_status = "ended"
        experiment.ended_at = utc_now()
        experiment.ended_by = ended_by
        return await self.repository.save_experiment(db, experiment)

    async def build_experiment_story(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> dict:
        """Reconstruct an experiment's pipeline as an ordered, log-traceable story.

        The spine mirrors the rendered story slides (lesson plan -> diagnostic ->
        learner band -> base pack -> personalised pack -> ratings). For each LLM-backed
        stage we attach the matching generation-log correlation ids so the UI can replay
        exactly how that step was produced; non-LLM stages carry an explanatory note.
        Upstream stages link by ``plan_version_id``; the experiment's own condition
        generations link by ``experiment_id`` (already tagged at run time).
        """
        from app.domains.replay.application.service import ReplayApplicationService

        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        context = await ExperimentContextApplicationService(self.repository).get_experiment_context(
            db=db, experiment=experiment
        )

        session_plan = as_object(context.plan_version.session_plan) or {}
        curriculum = {
            "subject": session_plan.get("subject"),
            "grade": session_plan.get("grade"),
            "term": session_plan.get("term"),
            "week": session_plan.get("week"),
            "topic": session_plan.get("topic"),
            "subtopic": session_plan.get("subtopic"),
        }

        replay = ReplayApplicationService(db)
        events = await replay.list_for_experiment(
            experiment_id=experiment_id,
            plan_version_id=experiment.plan_version_id,
            session_id=getattr(context.lesson_plan, "session_id", None),
        )

        def trace_for(kinds: set[str]) -> tuple[list[str], int]:
            correlation_ids: list[str] = []
            count = 0
            for event in events:
                if event.kind not in kinds:
                    continue
                count += 1
                if event.correlation_id and event.correlation_id not in correlation_ids:
                    correlation_ids.append(event.correlation_id)
            return correlation_ids, count

        not_recorded = "Trace not recorded (generated before logging was enabled)."
        lp_ids, lp_n = trace_for({"lesson_plan", "lesson_plan_revision"})
        dg_ids, dg_n = trace_for({"diagnostic", "diagnostic_revision"})
        base_ids, base_n = trace_for({"study_pack_base"})
        cond_ids, cond_n = trace_for({"experiment_condition"})

        def stage(
            key: str,
            title: str,
            *,
            llm: bool,
            ids: list[str],
            count: int,
            note: str | None,
        ) -> dict:
            return {
                "key": key,
                "title": title,
                "llm": llm,
                "correlation_ids": ids,
                "event_count": count,
                "note": note,
            }

        stages = [
            stage(
                "lesson_plan",
                "Lesson plan",
                llm=True,
                ids=lp_ids,
                count=lp_n,
                note=None if lp_n else not_recorded,
            ),
            stage(
                "diagnostic",
                "Exit diagnostic",
                llm=True,
                ids=dg_ids,
                count=dg_n,
                note=None if dg_n else not_recorded,
            ),
            stage(
                "learner_state",
                "Learner band",
                llm=False,
                ids=[],
                count=0,
                note="Diagnostic scoring places the learner in a band — no LLM call.",
            ),
            stage(
                "base",
                "Class base pack",
                llm=True,
                ids=base_ids or cond_ids,
                count=base_n or cond_n,
                note=None if (base_n or cond_n) else not_recorded,
            ),
            stage(
                "personalised",
                "Personalised pack",
                llm=True,
                ids=cond_ids,
                count=cond_n,
                note=None if cond_n else not_recorded,
            ),
            stage(
                "ratings",
                "Expert ratings",
                llm=False,
                ids=[],
                count=0,
                note="Blinded expert evaluation — no LLM call.",
            ),
        ]

        return {
            "experiment_id": experiment.experiment_id,
            "plan_version_id": experiment.plan_version_id,
            "lesson_title": context.lesson_title,
            "curriculum": curriculum,
            "lesson_plan": session_plan or None,
            "stages": stages,
        }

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

        experiment.focal_learner_ids_json = normalized_ids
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
            self.repository, db, lesson_plan.session_id
        )
        if lesson_period is not None and lesson_period.scheme_of_work is not None:
            if (
                workspace.term_class_subject is None
                or lesson_period.scheme_of_work.term_class_subject_id
                != workspace.term_class_subject.id
            ):
                raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")
            return

        session_plan = as_object(plan_version.session_plan) or {}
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
            as_text(session_plan.get("subject")) not in {None, subject_name}
            or as_text(session_plan.get("grade")) not in {None, grade_level}
            or as_text(session_plan.get("term")) not in {None, term}
        ):
            raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")
