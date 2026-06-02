from __future__ import annotations

import re
import uuid
from copy import deepcopy
from dataclasses import dataclass
from typing import cast
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.build_jobs import ArtefactLifecycleManager
from app.domains.artefacts.core.application.service import ArtefactApplicationService
from app.domains.artefacts.core.infrastructure.models import Artefact, ArtefactPlan
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.experiments.domain import (
    H1_CONDITION_PROFILES,
    ConditionCode,
    ExecutionStatus,
    FocalCaseType,
    Hypothesis,
    PacketStatus,
)
from app.domains.experiments.infrastructure.models import (
    EvaluationPacket,
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learner_state import LearnerStateService
from app.domains.learner_state.domain.models import LearnerState
from app.domains.learner_state.domain.models import (
    ObjectiveLearnerState as LearnerObjectiveState,
)
from app.domains.learners.models import LearnerProfile
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject, JsonValue
from app.shared.time import utc_now

FOCAL_CASE_SEQUENCE: tuple[FocalCaseType, ...] = (
    FocalCaseType.REMEDIATE,
    FocalCaseType.REINFORCE,
    FocalCaseType.EXTEND,
    FocalCaseType.MIXED_OR_MISCONCEPTION,
)


@dataclass(frozen=True)
class ExperimentApplicationError(Exception):
    status_code: int
    detail: str


@dataclass(frozen=True)
class ExperimentLessonCandidate:
    lesson_period: LessonPeriod
    approved_versions: list[tuple[PlanVersion, LessonPlan]]


@dataclass(frozen=True)
class ExperimentFocalLearnerCandidate:
    learner: LearnerProfile
    diagnostic: ExitTicketSubmission | None


@dataclass(frozen=True)
class ExperimentContext:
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


def _json_object_or_none(value: object) -> JsonObject | None:
    if not isinstance(value, dict):
        return None
    return cast(JsonObject, value)


def _json_object_list(value: JsonValue | None) -> list[JsonObject]:
    if not isinstance(value, list):
        return []
    return [cast(JsonObject, item) for item in value if isinstance(item, dict)]


def _safe_uuid(value: str | None) -> uuid.UUID | None:
    if value is None:
        return None
    try:
        return uuid.UUID(value)
    except ValueError:
        return None


def _text_or_none(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    return text or None


def _normalize_segment(value: str | None, fallback: str) -> str:
    if value is None:
        return fallback
    cleaned = re.sub(r"[^A-Z0-9]+", "-", value.upper()).strip("-")
    return cleaned or fallback


def _term_code(term: str | None) -> str:
    normalized = (term or "").strip().lower()
    if "first" in normalized or "1st" in normalized or normalized.endswith("1"):
        return "T1"
    if "second" in normalized or "2nd" in normalized or normalized.endswith("2"):
        return "T2"
    if "third" in normalized or "3rd" in normalized or normalized.endswith("3"):
        return "T3"
    return _normalize_segment(term, "TERM")


def _to_spec_objective_state(state: LearnerObjectiveState):
    """Map a production objective-indexed learner state to the spec H2 contract."""
    from app.domains.experiments.study_pack.requests import (
        ObjectiveLearnerState as SpecObjectiveLearnerState,
    )

    return SpecObjectiveLearnerState(
        lesson_objective_id=state.lesson_objective_id,
        status=state.band,
        mastery_score=state.mastery_score,
        confidence=state.confidence,
        difficulty=state.perceived_difficulty,
        misconceptions=[state.misconception_code] if state.misconception_code else [],
        evidence_refs=list(state.evidence_refs),
    )


class ExperimentApplicationService:
    def __init__(
        self,
        repository: ExperimentRepository | None = None,
        artefact_service: ArtefactApplicationService | None = None,
        lifecycle_manager: ArtefactLifecycleManager | None = None,
        learner_state_service: LearnerStateService | None = None,
    ) -> None:
        self.repository = repository or ExperimentRepository()
        self.artefact_service = artefact_service or ArtefactApplicationService()
        self.lifecycle_manager = lifecycle_manager or ArtefactLifecycleManager()
        self.learner_state_service = learner_state_service or LearnerStateService()

    async def create_or_get_experiment(
        self,
        *,
        db: AsyncSession,
        teacher_workspace_id: UUID,
        plan_version_id: str,
    ) -> Experiment:
        workspace = await self._workspace_or_error(db=db, workspace_id=teacher_workspace_id)
        plan_version, lesson_plan = await self._plan_version_record_or_error(
            db=db,
            plan_version_id=plan_version_id,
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

        code_prefix = self._experiment_code_prefix(workspace)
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

    async def list_workspace_options(
        self,
        *,
        db: AsyncSession,
        school_id: UUID | None = None,
    ) -> list[TeacherWorkspace]:
        return list(
            await self.repository.list_researcher_workspaces(
                db,
                school_id=school_id,
            )
        )

    async def list_workspace_lessons(
        self,
        *,
        db: AsyncSession,
        workspace_id: UUID,
    ) -> list[ExperimentLessonCandidate]:
        workspace = await self._workspace_or_error(db=db, workspace_id=workspace_id)
        if workspace.term_class_subject is None:
            raise ExperimentApplicationError(409, "workspace_term_class_subject_missing")

        lessons = await self.repository.list_lessons_for_term_class_subject(
            db,
            term_class_subject_id=workspace.term_class_subject.id,
        )
        candidates: list[ExperimentLessonCandidate] = []
        for lesson in lessons:
            approved_versions = await self.repository.list_approved_plan_versions_for_session(
                db,
                session_id=str(lesson.id),
            )
            candidates.append(
                ExperimentLessonCandidate(
                    lesson_period=lesson,
                    approved_versions=approved_versions,
                )
            )
        return candidates

    async def list_approved_versions_for_workspace_lesson(
        self,
        *,
        db: AsyncSession,
        workspace_id: UUID,
        lesson_period_id: UUID,
    ) -> list[tuple[PlanVersion, LessonPlan, LessonPeriod]]:
        workspace = await self._workspace_or_error(db=db, workspace_id=workspace_id)
        lesson_period = await self.repository.get_lesson_period(db, lesson_period_id)
        if lesson_period is None or lesson_period.scheme_of_work is None:
            raise ExperimentApplicationError(404, "lesson_period_not_found")
        if (
            workspace.term_class_subject is None
            or lesson_period.scheme_of_work.term_class_subject_id != workspace.term_class_subject.id
        ):
            raise ExperimentApplicationError(409, "lesson_not_in_workspace")

        approved_versions = await self.repository.list_approved_plan_versions_for_session(
            db,
            session_id=str(lesson_period.id),
        )
        return [
            (plan_version, lesson_plan, lesson_period)
            for plan_version, lesson_plan in approved_versions
        ]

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

    async def get_experiment_context(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> ExperimentContext:
        workspace = await self._workspace_or_error(
            db=db,
            workspace_id=experiment.teacher_workspace_id,
        )
        plan_version, lesson_plan = await self._plan_version_record_or_error(
            db=db,
            plan_version_id=experiment.plan_version_id,
        )
        lesson_period = await self._resolve_lesson_period(db, lesson_plan.session_id)
        learner_count = 0
        diagnostic_count = 0
        if workspace.term_class_subject is not None:
            learner_count = await self.repository.count_learners_for_class(
                db,
                class_id=workspace.term_class_subject.class_id,
            )
            diagnostic_count = await self.repository.count_diagnostics_for_class_plan(
                db,
                class_id=workspace.term_class_subject.class_id,
                plan_version_id=experiment.plan_version_id,
            )
        session_plan = _json_object_or_none(plan_version.session_plan) or {}
        lesson_title = _text_or_none(session_plan.get("title")) or lesson_plan.title
        lesson_subtitle = (
            _text_or_none(session_plan.get("subtopic"))
            or (
                lesson_period.subtopic.title
                if lesson_period is not None and lesson_period.subtopic is not None
                else None
            )
        )
        if lesson_subtitle == lesson_title:
            lesson_subtitle = None
        base_pack_ready = (
            await self.repository.get_latest_class_level_artefact(
                db,
                plan_version_id=experiment.plan_version_id,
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
        return ExperimentContext(
            workspace=workspace,
            plan_version=plan_version,
            lesson_plan=lesson_plan,
            lesson_period=lesson_period,
            workspace_name=self._workspace_name(workspace),
            lesson_title=lesson_title,
            lesson_subtitle=lesson_subtitle,
            baseline_version_label=self._baseline_version_label(plan_version),
            learner_count=learner_count,
            diagnostic_count=diagnostic_count,
            base_pack_ready=base_pack_ready,
            base_pack_approved=base_pack_approved,
        )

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
        context = await self.get_experiment_context(db=db, experiment=experiment)

        session_plan = _json_object_or_none(context.plan_version.session_plan) or {}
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

    async def list_focal_learner_candidates(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> list[ExperimentFocalLearnerCandidate]:
        context = await self.get_experiment_context(db=db, experiment=experiment)
        if context.workspace.term_class_subject is None:
            return []

        learners = await self.repository.list_all_learners_for_class(
            db,
            class_id=context.workspace.term_class_subject.class_id,
        )
        candidates: list[ExperimentFocalLearnerCandidate] = []
        for learner in learners:
            diagnostic = await self.repository.latest_diagnostic_for_learner(
                db,
                learner_id=learner.student_id,
                plan_version_id=experiment.plan_version_id,
            )
            candidates.append(
                ExperimentFocalLearnerCandidate(
                    learner=learner,
                    diagnostic=diagnostic,
                )
            )
        return candidates

    async def list_selected_focal_learner_candidates(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> list[ExperimentFocalLearnerCandidate]:
        selected_ids = list(experiment.focal_learner_ids_json or [])
        if not selected_ids:
            return []

        candidate_map = {
            candidate.learner.student_id: candidate
            for candidate in await self.list_focal_learner_candidates(db=db, experiment=experiment)
        }
        return [
            candidate_map[learner_id]
            for learner_id in selected_ids
            if learner_id in candidate_map
        ]

    async def update_focal_learners(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        learner_ids: list[str],
    ) -> Experiment:
        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        normalized_ids = list(dict.fromkeys(learner_ids))
        candidates = await self.list_focal_learner_candidates(db=db, experiment=experiment)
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

    async def start_execution(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        hypothesis: Hypothesis,
        runtime_snapshot: JsonObject | None,
        focal_case_count: int,
    ) -> ExperimentExecution:
        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        context = await self.get_experiment_context(db=db, experiment=experiment)

        if context.plan_version.status != "approved":
            raise ExperimentApplicationError(409, "plan_version_not_approved")

        session_plan_payload = _json_object_or_none(context.plan_version.session_plan)
        if session_plan_payload is None:
            raise ExperimentApplicationError(409, "plan_version_session_plan_missing")

        execution = await self.repository.save_execution(
            db,
            ExperimentExecution(
                execution_id=new_public_id(PublicIdPrefix.EXPERIMENT_EXECUTION),
                experiment_db_id=experiment.id,
                hypothesis=hypothesis.value,
                attempt_number=await self.repository.next_attempt_number(
                    db,
                    experiment_db_id=experiment.id,
                    hypothesis=hypothesis,
                ),
                status=ExecutionStatus.CREATED.value,
                runtime_snapshot_json=runtime_snapshot,
                error_message=None,
                created_at=utc_now(),
                updated_at=utc_now(),
            ),
        )

        if hypothesis == Hypothesis.H1:
            await self._start_h1_execution(
                db=db,
                experiment=experiment,
                execution=execution,
                session_plan_payload=session_plan_payload,
            )
        else:
            await self._start_h2_execution(
                db=db,
                experiment=experiment,
                execution=execution,
                workspace=context.workspace,
                focal_case_count=focal_case_count,
            )

        execution.status = ExecutionStatus.QUEUED.value
        execution.updated_at = utc_now()
        await self.repository.update_execution(db, execution)
        return execution

    async def get_execution(
        self,
        *,
        db: AsyncSession,
        execution_id: str,
    ) -> ExperimentExecution:
        execution = await self.repository.get_execution(db, execution_id)
        if execution is None:
            raise ExperimentApplicationError(404, "execution_not_found")
        return execution

    async def sync_execution_progress(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
    ) -> ExperimentExecution:
        condition_runs = await self.repository.list_condition_runs(db, execution.id)
        # Conditioned executions have no build jobs — the background task generates
        # synchronously and owns the terminal status. It commits per learner, so
        # recomputing from partial runs would flip the execution to SUCCEEDED
        # before every focal learner is done. Trust the task's status instead.
        if condition_runs and not any(run.artefact_build_job_id for run in condition_runs):
            return execution
        changed = False
        synchronized_statuses: list[str] = []

        for condition_run in condition_runs:
            job_id = condition_run.artefact_build_job_id
            if not job_id:
                synchronized_statuses.append(condition_run.status)
                continue

            build_job = await self.repository.get_build_job(db, job_id)
            if build_job is None:
                synchronized_statuses.append(condition_run.status)
                continue

            next_status = build_job.status
            next_artefact_id = build_job.artefact_id
            next_error = build_job.error_message
            synchronized_statuses.append(next_status)

            if (
                condition_run.status != next_status
                or condition_run.artefact_id != next_artefact_id
                or condition_run.error_message != next_error
            ):
                condition_run.status = next_status
                condition_run.artefact_id = next_artefact_id
                condition_run.error_message = next_error
                condition_run.updated_at = utc_now()
                await self.repository.update_condition_run(db, condition_run)
                changed = True

        next_execution_status = execution.status
        if synchronized_statuses:
            if any(status == ExecutionStatus.FAILED.value for status in synchronized_statuses):
                next_execution_status = ExecutionStatus.FAILED.value
            elif all(status == ExecutionStatus.SUCCEEDED.value for status in synchronized_statuses):
                next_execution_status = ExecutionStatus.SUCCEEDED.value
            elif any(status == ExecutionStatus.RUNNING.value for status in synchronized_statuses):
                next_execution_status = ExecutionStatus.RUNNING.value
            elif any(status == ExecutionStatus.QUEUED.value for status in synchronized_statuses):
                next_execution_status = ExecutionStatus.QUEUED.value
            else:
                next_execution_status = ExecutionStatus.CREATED.value

        if execution.status != next_execution_status:
            execution.status = next_execution_status
            execution.updated_at = utc_now()
            await self.repository.update_execution(db, execution)
            changed = True

        if changed:
            refreshed = await self.repository.get_execution_by_db_id(db, execution.id)
            if refreshed is not None:
                return refreshed
        return execution

    async def export_packets(
        self,
        *,
        db: AsyncSession,
        execution_id: str,
    ) -> list[EvaluationPacket]:
        execution = await self.get_execution(db=db, execution_id=execution_id)
        execution = await self.sync_execution_progress(db=db, execution=execution)
        existing_packets = await self.repository.list_packets(db, execution.id)
        condition_runs = await self.repository.list_condition_runs(db, execution.id)
        if existing_packets and self._packets_match_execution(
            execution=execution,
            condition_runs=condition_runs,
            packets=existing_packets,
        ):
            return sorted(existing_packets, key=lambda packet: packet.created_at)
        if existing_packets:
            await self.repository.delete_packets(
                db,
                packet_ids=[packet.id for packet in existing_packets],
            )
        if execution.hypothesis == Hypothesis.H1.value:
            return await self._export_h1_packets(
                db=db,
                execution=execution,
                condition_runs=condition_runs,
            )

        focal_cases = await self.repository.list_focal_cases(db, execution.id)
        return await self._export_h2_packets(
            db=db,
            execution=execution,
            condition_runs=condition_runs,
            focal_cases=focal_cases,
        )

    async def build_results_summary(
        self,
        *,
        db: AsyncSession,
        experiment_id: str | None = None,
        execution_id: str | None = None,
    ) -> JsonObject:
        execution = await self._resolve_summary_execution(
            db=db,
            experiment_id=experiment_id,
            execution_id=execution_id,
        )
        execution = await self.sync_execution_progress(db=db, execution=execution)
        condition_runs = await self.repository.list_condition_runs(db, execution.id)
        focal_cases = await self.repository.list_focal_cases(db, execution.id)
        packets = await self.repository.list_packets(db, execution.id)

        status_counts: dict[str, int] = {}
        for run in condition_runs:
            status_counts[run.status] = status_counts.get(run.status, 0) + 1

        return {
            "execution_id": execution.execution_id,
            "hypothesis": execution.hypothesis,
            "attempt_number": execution.attempt_number,
            "status": execution.status,
            "condition_run_count": len(condition_runs),
            "focal_case_count": len(focal_cases),
            "packet_count": len(packets),
            "status_counts": status_counts,
            "condition_runs": [
                {
                    "experiment_condition_run_id": run.experiment_condition_run_id,
                    "condition_code": run.condition_code,
                    "status": run.status,
                    "learner_id": run.learner_id,
                    "artefact_plan_id": run.artefact_plan_id,
                    "artefact_build_job_id": run.artefact_build_job_id,
                    "artefact_id": run.artefact_id,
                    "error_message": run.error_message,
                }
                for run in condition_runs
            ],
            "focal_cases": [
                {
                    "experiment_focal_case_id": focal_case.experiment_focal_case_id,
                    "learner_id": focal_case.learner_id,
                    "focal_case_type": focal_case.focal_case_type,
                }
                for focal_case in focal_cases
            ],
            "packets": [
                {
                    "evaluation_packet_id": packet.evaluation_packet_id,
                    "packet_code": packet.packet_code,
                    "status": packet.status,
                    "primary_condition_run_id": packet.primary_condition_run_id,
                    "experiment_focal_case_id": packet.experiment_focal_case_id,
                    "condition_run_ids": list(packet.condition_run_ids_json),
                }
                for packet in packets
            ],
        }

    async def _export_h1_packets(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
        condition_runs: list[ExperimentConditionRun],
    ) -> list[EvaluationPacket]:
        order = {
            ConditionCode.C0.value: 0,
            ConditionCode.C1.value: 1,
            ConditionCode.C2.value: 2,
            ConditionCode.C3.value: 3,
        }
        sorted_runs = sorted(
            condition_runs,
            key=lambda run: order.get(run.condition_code, len(order)),
        )
        if len(sorted_runs) != len(H1_CONDITION_PROFILES):
            raise ExperimentApplicationError(409, "h1_packet_export_condition_count_mismatch")

        packets: list[EvaluationPacket] = []
        for run in sorted_runs:
            if not run.experiment_condition_run_id or not run.artefact_id:
                raise ExperimentApplicationError(409, "execution_packets_not_ready")
            packets.append(
                EvaluationPacket(
                    evaluation_packet_id=new_public_id(PublicIdPrefix.EVALUATION_PACKET),
                    execution_db_id=execution.id,
                    packet_code=new_public_id(PublicIdPrefix.EVALUATION_PACKET),
                    hypothesis=execution.hypothesis,
                    status=PacketStatus.READY.value,
                    primary_condition_run_id=run.experiment_condition_run_id,
                    experiment_focal_case_id=None,
                    export_refs_json={
                        "condition_code": run.condition_code,
                        "artefact_ids": [run.artefact_id],
                    },
                    condition_run_ids_json=[run.experiment_condition_run_id],
                    created_at=utc_now(),
                    updated_at=utc_now(),
                )
            )
        return await self.repository.save_packets(db, packets=packets)

    async def _export_h2_packets(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
        condition_runs: list[ExperimentConditionRun],
        focal_cases: list[ExperimentFocalCase],
    ) -> list[EvaluationPacket]:
        focal_case_by_id = {focal_case.id: focal_case for focal_case in focal_cases}
        runs_by_focal_case: dict[uuid.UUID, dict[str, ExperimentConditionRun]] = {}
        for run in condition_runs:
            if run.focal_case_db_id is None:
                continue
            runs_by_focal_case.setdefault(run.focal_case_db_id, {})[run.condition_code] = run

        packets: list[EvaluationPacket] = []
        for focal_case in focal_cases:
            run_pair = runs_by_focal_case.get(focal_case.id, {})
            p0_run = run_pair.get(ConditionCode.P0.value)
            p1_run = run_pair.get(ConditionCode.P1.value)
            if p0_run is None or p1_run is None:
                raise ExperimentApplicationError(409, "h2_packet_export_condition_pair_missing")
            if (
                not p0_run.experiment_condition_run_id
                or not p1_run.experiment_condition_run_id
                or not p0_run.artefact_id
                or not p1_run.artefact_id
            ):
                raise ExperimentApplicationError(409, "execution_packets_not_ready")

            packets.extend(
                [
                    EvaluationPacket(
                        evaluation_packet_id=new_public_id(PublicIdPrefix.EVALUATION_PACKET),
                        execution_db_id=execution.id,
                        packet_code=new_public_id(PublicIdPrefix.EVALUATION_PACKET),
                        hypothesis=execution.hypothesis,
                        status=PacketStatus.READY.value,
                        primary_condition_run_id=p0_run.experiment_condition_run_id,
                        experiment_focal_case_id=focal_case.experiment_focal_case_id,
                        export_refs_json={
                            "condition_code": p0_run.condition_code,
                            "focal_case_type": focal_case.focal_case_type,
                            "artefact_ids": [p0_run.artefact_id],
                        },
                        condition_run_ids_json=[p0_run.experiment_condition_run_id],
                        created_at=utc_now(),
                        updated_at=utc_now(),
                    ),
                    EvaluationPacket(
                        evaluation_packet_id=new_public_id(PublicIdPrefix.EVALUATION_PACKET),
                        execution_db_id=execution.id,
                        packet_code=new_public_id(PublicIdPrefix.EVALUATION_PACKET),
                        hypothesis=execution.hypothesis,
                        status=PacketStatus.READY.value,
                        primary_condition_run_id=p1_run.experiment_condition_run_id,
                        experiment_focal_case_id=focal_case.experiment_focal_case_id,
                        export_refs_json={
                            "condition_code": p1_run.condition_code,
                            "focal_case_type": focal_case.focal_case_type,
                            "artefact_ids": [p0_run.artefact_id, p1_run.artefact_id],
                        },
                        condition_run_ids_json=[
                            p0_run.experiment_condition_run_id,
                            p1_run.experiment_condition_run_id,
                        ],
                        created_at=utc_now(),
                        updated_at=utc_now(),
                    ),
                ]
            )

        expected_packet_count = len(focal_case_by_id) * 2
        if len(packets) != expected_packet_count:
            raise ExperimentApplicationError(409, "h2_packet_export_count_mismatch")
        return await self.repository.save_packets(db, packets=packets)

    def _packets_match_execution(
        self,
        *,
        execution: ExperimentExecution,
        condition_runs: list[ExperimentConditionRun],
        packets: list[EvaluationPacket],
    ) -> bool:
        if execution.hypothesis == Hypothesis.H1.value:
            expected_run_ids = {
                run.experiment_condition_run_id
                for run in condition_runs
                if run.experiment_condition_run_id and run.artefact_id
            }
            actual_run_ids = {packet.primary_condition_run_id for packet in packets}
            return len(expected_run_ids) == 4 and actual_run_ids == expected_run_ids

        focal_case_run_pairs: dict[uuid.UUID, set[str]] = {}
        for run in condition_runs:
            if (
                run.focal_case_db_id is None
                or not run.experiment_condition_run_id
                or not run.artefact_id
            ):
                continue
            focal_case_run_pairs.setdefault(run.focal_case_db_id, set()).add(run.condition_code)

        if len(packets) != len(focal_case_run_pairs) * 2:
            return False

        grouped_packets: dict[str, set[str]] = {}
        packet_run_ids = {
            packet.primary_condition_run_id for packet in packets if packet.experiment_focal_case_id
        }
        valid_run_ids = {
            run.experiment_condition_run_id
            for run in condition_runs
            if run.experiment_condition_run_id and run.artefact_id
        }
        if not packet_run_ids.issubset(valid_run_ids):
            return False

        for packet in packets:
            if not packet.experiment_focal_case_id:
                return False
            grouped_packets.setdefault(packet.experiment_focal_case_id, set()).add(
                packet.primary_condition_run_id
            )
        return len(grouped_packets) * 2 == len(packets)

    async def _start_h1_execution(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
        execution: ExperimentExecution,
        session_plan_payload: JsonObject,
    ) -> None:
        # Spec-faithful conditioned generation (eval-plan §8-23) runs in the
        # background on the artefacts queue: each H1 condition (C0-C3) becomes a
        # reproducible ExperimentConditionRun with a materialised
        # PostClassReviewPack artefact, so raters evaluate genuinely different
        # conditions. The task re-reads the plan version, so the payload is unused.
        del session_plan_payload, experiment
        from app.domains.experiments.tasks import run_conditioned_execution

        await db.commit()  # make the execution row visible to the worker
        run_conditioned_execution.delay(execution.execution_id)

    async def _start_h2_execution(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
        execution: ExperimentExecution,
        workspace: TeacherWorkspace,
        focal_case_count: int,
    ) -> None:
        # Spec-faithful P0/P1 generation runs in the background (artefacts queue):
        # the task calls run_h2_conditioned (approved C3 base -> P0 reuse + P1
        # personalised per focal learner). Validation/selection happens there.
        del workspace, focal_case_count, experiment
        from app.domains.experiments.tasks import run_conditioned_execution

        await db.commit()  # make the execution row visible to the worker
        run_conditioned_execution.delay(execution.execution_id)

    async def run_h2_conditioned(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
    ) -> None:
        """Spec-faithful H2: one approved C3 base pack, then P0 (reuse) + P1
        (objective-indexed personalisation) per selected focal learner."""
        from app.domains.experiments.study_pack.profiles import (
            profile_for as study_pack_profile_for,
        )
        from app.domains.experiments.study_pack.runner import ConditionedExperimentRunner
        from app.domains.experiments.study_pack.service import ConditionedStudyPackService
        from app.domains.experiments.study_pack.study_design import PILOT_ONE_LESSON_CONFIG

        experiment = await self.repository.get_experiment_by_db_id(db, execution.experiment_db_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        context = await self.get_experiment_context(db=db, experiment=experiment)
        session_plan = _json_object_or_none(context.plan_version.session_plan)
        if session_plan is None:
            raise ExperimentApplicationError(409, "plan_version_session_plan_missing")
        class_id = (
            context.workspace.term_class_subject.class_id
            if context.workspace.term_class_subject is not None
            else None
        )
        if class_id is None:
            raise ExperimentApplicationError(409, "workspace_class_not_found")
        learners = await self._selected_focal_learners(
            db=db, experiment=experiment, class_id=class_id
        )
        if not learners:
            raise ExperimentApplicationError(409, "focal_learners_not_selected")

        service = ConditionedStudyPackService()
        runner = ConditionedExperimentRunner(service)
        # The approved full-system base pack (C3), generated once and shared by
        # every focal learner's P0 (reuse) and P1 (personalise).
        base_result = await service.generate_base(
            experiment_id=experiment.experiment_id,
            lesson_id=experiment.plan_version_id,
            session_plan=session_plan,
            profile=study_pack_profile_for(Hypothesis.H1, ConditionCode.C3),
        )
        base_pack_id = f"c3-base:{execution.execution_id}"
        for index, learner in enumerate(learners):
            learner_state, focal_case = await self._create_focal_case(
                db=db, execution=execution, experiment=experiment, learner=learner, rank=index
            )
            learner_states = {
                objective.lesson_objective_id: _to_spec_objective_state(objective)
                for objective in learner_state.objective_states
            }
            await runner.run_h2_for_learner(
                db=db,
                execution_db_id=execution.id,
                execution_id=execution.execution_id,
                experiment_id=experiment.experiment_id,
                lesson_id=experiment.plan_version_id,
                plan_version_id=experiment.plan_version_id,
                session_plan=session_plan,
                base_sections=base_result.sections,
                learner_states=learner_states,
                base_pack_id=base_pack_id,
                focal_learner_id=learner.student_id,
                focal_case_db_id=focal_case.id,
                study_config=PILOT_ONE_LESSON_CONFIG,
            )

    async def _selected_focal_learners(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
        class_id: UUID,
    ) -> list[LearnerProfile]:
        selected_ids = list(experiment.focal_learner_ids_json or [])
        if not selected_ids:
            return []

        learner_map = {
            learner.student_id: learner
            for learner in await self.repository.list_all_learners_for_class(db, class_id=class_id)
        }
        learners: list[LearnerProfile] = []
        for learner_id in selected_ids:
            learner = learner_map.get(learner_id)
            if learner is None:
                raise ExperimentApplicationError(409, "focal_learner_not_in_workspace_class")
            diagnostic = await self.repository.latest_diagnostic_for_learner(
                db,
                learner_id=learner.student_id,
                plan_version_id=experiment.plan_version_id,
            )
            if diagnostic is None:
                raise ExperimentApplicationError(409, "focal_learner_evidence_missing")
            learners.append(learner)
        return learners

    async def _create_focal_case(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
        experiment: Experiment,
        learner: LearnerProfile,
        rank: int,
    ) -> tuple[LearnerState, ExperimentFocalCase]:
        diagnostic = await self.repository.latest_diagnostic_for_learner(
            db,
            learner_id=learner.student_id,
            plan_version_id=experiment.plan_version_id,
        )
        diagnostic_results = (
            _json_object_or_none(diagnostic.results_json) if diagnostic is not None else None
        )
        learner_state = self.learner_state_service.build(
            student_id=learner.student_id,
            student_profile=learner,
            diagnostic_id=diagnostic.diagnostic_id if diagnostic is not None else None,
            diagnostic_results=diagnostic_results,
        )
        focal_case_type = FOCAL_CASE_SEQUENCE[rank % len(FOCAL_CASE_SEQUENCE)]
        focal_case = await self.repository.save_focal_case(
            db,
            ExperimentFocalCase(
                experiment_focal_case_id=new_public_id(PublicIdPrefix.EXPERIMENT_FOCAL_CASE),
                execution_db_id=execution.id,
                learner_id=learner.student_id,
                focal_case_type=focal_case_type.value,
                learner_state_snapshot_json=learner_state.model_dump(mode="json"),
                selection_metadata_json={
                    "selection_rank": rank + 1,
                    "source": "selected_focal_learners",
                },
                created_at=utc_now(),
            ),
        )
        return learner_state, focal_case

    async def _create_p0_run(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
        focal_case: ExperimentFocalCase,
        base_artefact: Artefact,
        class_level_plan: ArtefactPlan,
    ) -> None:
        await self.repository.save_condition_run(
            db,
            ExperimentConditionRun(
                experiment_condition_run_id=new_public_id(
                    PublicIdPrefix.EXPERIMENT_CONDITION_RUN
                ),
                execution_db_id=execution.id,
                focal_case_db_id=focal_case.id,
                hypothesis=Hypothesis.H2.value,
                condition_code=ConditionCode.P0.value,
                learner_id=focal_case.learner_id,
                artefact_plan_id=class_level_plan.artefact_plan_id,
                artefact_build_job_id=None,
                artefact_id=base_artefact.artefact_id,
                status=ExecutionStatus.SUCCEEDED.value,
                error_message=None,
                created_at=utc_now(),
                updated_at=utc_now(),
            ),
        )

    async def _create_p1_run(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
        execution: ExperimentExecution,
        focal_case: ExperimentFocalCase,
        learner_state: LearnerState,
        class_level_plan: ArtefactPlan,
    ) -> None:
        condition_run = await self.repository.save_condition_run(
            db,
            ExperimentConditionRun(
                experiment_condition_run_id=new_public_id(
                    PublicIdPrefix.EXPERIMENT_CONDITION_RUN
                ),
                execution_db_id=execution.id,
                focal_case_db_id=focal_case.id,
                hypothesis=Hypothesis.H2.value,
                condition_code=ConditionCode.P1.value,
                learner_id=focal_case.learner_id,
                artefact_plan_id=None,
                artefact_build_job_id=None,
                artefact_id=None,
                status=ExecutionStatus.CREATED.value,
                error_message=None,
                created_at=utc_now(),
                updated_at=utc_now(),
            ),
        )
        learner_plan = await self.artefact_service.create_learner_level_plan(
            db=db,
            class_level_plan=class_level_plan,
            learner_state=learner_state,
            experiment_condition_run_id=condition_run.experiment_condition_run_id,
        )
        job = await self.lifecycle_manager.create_build_job(
            db=db,
            plan_version_id=experiment.plan_version_id,
            artefact_plan_id=learner_plan.artefact_plan_id,
            run_sync=False,
            allow_unapproved=False,
            max_retries=1,
            batch_id=execution.execution_id,
            source="experiments_h2",
            experiment_condition_run_id=condition_run.experiment_condition_run_id,
            extra_run_metadata={
                "experiment_id": experiment.experiment_id,
                "execution_id": execution.execution_id,
                "hypothesis": Hypothesis.H2.value,
                "condition_code": ConditionCode.P1.value,
                "learner_id": focal_case.learner_id,
            },
        )
        condition_run.artefact_plan_id = learner_plan.artefact_plan_id
        condition_run.artefact_build_job_id = job.artefact_build_job_id
        condition_run.status = job.status
        condition_run.updated_at = utc_now()
        await self.repository.update_condition_run(db, condition_run)

    async def _resolve_summary_execution(
        self,
        *,
        db: AsyncSession,
        experiment_id: str | None,
        execution_id: str | None,
    ) -> ExperimentExecution:
        if execution_id is not None:
            return await self.get_execution(db=db, execution_id=execution_id)
        if experiment_id is None:
            raise ExperimentApplicationError(422, "experiment_or_execution_required")

        experiment = await self.get_experiment(db=db, experiment_id=experiment_id)
        executions = await self.repository.list_executions_for_experiment(db, experiment.id)
        if not executions:
            raise ExperimentApplicationError(404, "experiment_execution_not_found")
        return executions[0]

    async def _resolve_class_level_plan(
        self,
        *,
        db: AsyncSession,
        base_artefact: Artefact,
        experiment: Experiment,
    ) -> ArtefactPlan:
        if base_artefact.source_artefact_plan_id:
            artefact_plan = await self.repository.get_artefact_plan(
                db,
                base_artefact.source_artefact_plan_id,
            )
            if artefact_plan is not None:
                return artefact_plan

        plan_version = await self.repository.get_plan_version(db, experiment.plan_version_id)
        if plan_version is None:
            raise ExperimentApplicationError(404, "plan_version_not_found")

        session_plan_payload = _json_object_or_none(plan_version.session_plan)
        if session_plan_payload is None:
            raise ExperimentApplicationError(409, "plan_version_session_plan_missing")

        return await self.artefact_service.get_or_create_class_level_plan(
            db=db,
            plan_version_id=experiment.plan_version_id,
            session_plan_payload=session_plan_payload,
        )

    async def _workspace_or_error(
        self,
        *,
        db: AsyncSession,
        workspace_id: UUID,
    ) -> TeacherWorkspace:
        workspace = await self.repository.get_workspace(db, workspace_id)
        if workspace is None:
            raise ExperimentApplicationError(404, "teacher_workspace_not_found")
        return workspace

    async def _plan_version_record_or_error(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
    ) -> tuple[PlanVersion, LessonPlan]:
        record = await self.repository.get_plan_version_plan(
            db,
            plan_version_id=plan_version_id,
        )
        if record is None:
            raise ExperimentApplicationError(404, "plan_version_not_found")
        return record

    async def _ensure_plan_matches_workspace(
        self,
        *,
        db: AsyncSession,
        workspace: TeacherWorkspace,
        lesson_plan: LessonPlan,
        plan_version: PlanVersion,
    ) -> None:
        lesson_period = await self._resolve_lesson_period(db, lesson_plan.session_id)
        if lesson_period is not None and lesson_period.scheme_of_work is not None:
            if (
                workspace.term_class_subject is None
                or lesson_period.scheme_of_work.term_class_subject_id
                != workspace.term_class_subject.id
            ):
                raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")
            return

        session_plan = _json_object_or_none(plan_version.session_plan) or {}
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
            workspace.term_class_subject.term
            if workspace.term_class_subject is not None
            else None
        )
        if (
            _text_or_none(session_plan.get("subject")) not in {None, subject_name}
            or _text_or_none(session_plan.get("grade")) not in {None, grade_level}
            or _text_or_none(session_plan.get("term")) not in {None, term}
        ):
            raise ExperimentApplicationError(409, "plan_version_workspace_mismatch")

    async def _resolve_lesson_period(
        self,
        db: AsyncSession,
        session_id: str,
    ) -> LessonPeriod | None:
        lesson_period_id = _safe_uuid(session_id)
        if lesson_period_id is None:
            return None
        return await self.repository.get_lesson_period(db, lesson_period_id)

    def _workspace_name(self, workspace: TeacherWorkspace) -> str:
        school_name = (
            workspace.term_class_subject.classroom.school.name
            if workspace.term_class_subject
            and workspace.term_class_subject.classroom
            and workspace.term_class_subject.classroom.school
            else "School"
        )
        class_name = (
            workspace.term_class_subject.classroom.name
            if workspace.term_class_subject and workspace.term_class_subject.classroom
            else "Class"
        )
        subject_name = (
            workspace.term_class_subject.course.subject.name
            if workspace.term_class_subject and workspace.term_class_subject.course
            else "Subject"
        )
        term = workspace.term_class_subject.term if workspace.term_class_subject else "Term"
        teacher_name = workspace.teacher.full_name or "Teacher" if workspace.teacher else "Teacher"
        return " · ".join([school_name, class_name, subject_name, term, teacher_name])

    def _baseline_version_label(self, plan_version: PlanVersion) -> str:
        if plan_version.approved_at is not None:
            stamp = plan_version.approved_at.strftime("%d %b %Y")
            return f"{plan_version.version_id} · approved {stamp}"
        return plan_version.version_id

    def _experiment_code_prefix(self, workspace: TeacherWorkspace) -> str:
        school_code = (
            workspace.term_class_subject.classroom.school.code
            if workspace.term_class_subject
            and workspace.term_class_subject.classroom
            and workspace.term_class_subject.classroom.school
            else None
        )
        grade_level = (
            workspace.term_class_subject.course.grade_level.name
            if workspace.term_class_subject and workspace.term_class_subject.course
            else None
        )
        subject_code = (
            workspace.term_class_subject.course.subject.code
            if workspace.term_class_subject and workspace.term_class_subject.course
            else None
        )
        term = workspace.term_class_subject.term if workspace.term_class_subject else None
        return "-".join(
            [
                "EXP",
                _normalize_segment(school_code, "SCH"),
                _normalize_segment(grade_level, "GRADE"),
                _normalize_segment(subject_code, "SUBJ"),
                _term_code(term),
            ]
        )

    def _conditioned_session_plan(
        self,
        session_plan_payload: JsonObject,
        condition_code: ConditionCode,
    ) -> JsonObject:
        conditioned_payload = deepcopy(session_plan_payload)
        empty_json_list: list[JsonValue] = []

        if condition_code == ConditionCode.C0:
            conditioned_payload["references"] = list(empty_json_list)
            conditioned_payload["instructional_materials"] = list(empty_json_list)
            conditioned_payload["entry_behaviour"] = list(empty_json_list)
            conditioned_payload["theme"] = None
            for step in _json_object_list(conditioned_payload.get("steps")):
                step["teacher_activities"] = list(empty_json_list)
                step["student_activities"] = list(empty_json_list)
                step["blocks"] = list(empty_json_list)
                if step.get("step_kind") == "core":
                    step["content"] = ""
            return conditioned_payload

        if condition_code == ConditionCode.C1:
            conditioned_payload["references"] = list(empty_json_list)
            conditioned_payload["instructional_materials"] = list(empty_json_list)
            conditioned_payload["entry_behaviour"] = list(empty_json_list)
            conditioned_payload["theme"] = None

        return conditioned_payload
