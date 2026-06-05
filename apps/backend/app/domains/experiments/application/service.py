from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from typing import TYPE_CHECKING, cast
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    from app.domains.artefacts.core.infrastructure.models import Artefact
    from app.domains.experiments.study_pack.requests import StudyPackSectionOutput

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.experiments.domain import (
    ConditionCode,
    ExecutionStatus,
    FocalCaseType,
    Hypothesis,
    PacketStatus,
)
from app.domains.experiments.infrastructure.models import (
    C4GovernanceDecision,
    EvaluationPacket,
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.profiles import (
    h1_main_condition_codes,
    profile_for,
)
from app.domains.learner_state import LearnerStateService
from app.domains.learner_state.domain.models import LearnerState
from app.domains.learner_state.domain.models import (
    ObjectiveLearnerState as LearnerObjectiveState,
)
from app.domains.learners.models import LearnerProfile
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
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
        lesson_subtitle = _text_or_none(session_plan.get("subtopic")) or (
            lesson_period.subtopic.title
            if lesson_period is not None and lesson_period.subtopic is not None
            else None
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
            candidate_map[learner_id] for learner_id in selected_ids if learner_id in candidate_map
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
        # Conditioned executions own their terminal status: the background spec task
        # generates each condition run synchronously and writes its status directly.
        # There are no build jobs to reconcile, so the execution is read as-is.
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
        if existing_packets and await self._packets_match_execution(
            db=db,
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

    @staticmethod
    def _h1_condition_is_teacher_gated(condition_code: str) -> bool:
        """True when this H1 condition carries a teacher-validation gate (C4).

        Reads the single condition registry, so adding/removing a gated
        condition needs no change here.
        """
        try:
            profile = profile_for(Hypothesis.H1, ConditionCode(condition_code))
        except ValueError:
            return False
        return profile.teacher_validation.enabled

    async def _artefact_is_approved(self, *, db: AsyncSession, artefact_id: str) -> bool:
        """Whether a materialised artefact has cleared the teacher review gate."""
        artefact = await self.repository.get_artefact(db, artefact_id)
        return artefact is not None and artefact.review_status == "approved"

    async def _h1_run_export_state(self, *, db: AsyncSession, run: ExperimentConditionRun) -> str:
        """Classify one H1 condition run for packet export.

        - ``"ready"``    — ship a packet now (artefact built; if gated, approved).
        - ``"deferred"`` — a teacher-validation-gated condition (C4) whose artefact
          is still building or awaiting approval. Skipped *without* blocking the
          other conditions; re-exported automatically once approved.
        - ``"pending"``  — an ungated condition (C0-C3) that has not finished
          generating. Blocks export (the caller raises ``not_ready``).
        """
        if not run.experiment_condition_run_id:
            return "pending"
        gated = self._h1_condition_is_teacher_gated(run.condition_code)
        if not run.artefact_id:
            return "deferred" if gated else "pending"
        if gated and not await self._artefact_is_approved(db=db, artefact_id=run.artefact_id):
            return "deferred"
        return "ready"

    async def _export_h1_packets(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
        condition_runs: list[ExperimentConditionRun],
    ) -> list[EvaluationPacket]:
        # June-5 settled design: C4 (teacher-gated) is separate teacher-governance
        # evidence, NOT an H1 rater packet. Only the main comparison conditions
        # (C0–C3) are exported to the rater queue; C4 is generated + gated but tracked
        # on its own governance track.
        main_codes = h1_main_condition_codes()
        order = {code.value: index for index, code in enumerate(main_codes)}
        main_runs = [
            run
            for run in condition_runs
            if not self._h1_condition_is_teacher_gated(run.condition_code)
        ]
        sorted_runs = sorted(
            main_runs,
            key=lambda run: order.get(run.condition_code, len(order)),
        )
        if len(sorted_runs) != len(main_codes):
            raise ExperimentApplicationError(409, "h1_packet_export_condition_count_mismatch")

        # Main conditions are ungated, so each must be fully generated before export.
        ready_runs: list[ExperimentConditionRun] = []
        for run in sorted_runs:
            state = await self._h1_run_export_state(db=db, run=run)
            if state == "pending":
                raise ExperimentApplicationError(409, "execution_packets_not_ready")
            if state == "ready":
                ready_runs.append(run)

        packets: list[EvaluationPacket] = []
        for run in ready_runs:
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

    async def _packets_match_execution(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
        condition_runs: list[ExperimentConditionRun],
        packets: list[EvaluationPacket],
    ) -> bool:
        if execution.hypothesis == Hypothesis.H1.value:
            # Only the main comparison conditions (C0–C3) are H1 rater packets; C4
            # (teacher-gated) is separate governance evidence, never exported here.
            expected_run_ids: set[str] = set()
            for run in condition_runs:
                if self._h1_condition_is_teacher_gated(run.condition_code):
                    continue
                if await self._h1_run_export_state(db=db, run=run) == "ready":
                    expected_run_ids.add(run.experiment_condition_run_id)
            if len(expected_run_ids) != len(h1_main_condition_codes()):
                return False
            actual_run_ids = {packet.primary_condition_run_id for packet in packets}
            return actual_run_ids == expected_run_ids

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

    async def _find_approved_c4_artefact(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> Artefact | None:
        """The teacher-approved C4 artefact for this experiment, or None."""
        for execution in await self.repository.list_executions_for_experiment(db, experiment.id):
            if execution.hypothesis != Hypothesis.H1.value:
                continue
            for run in await self.repository.list_condition_runs(db, execution.id):
                if run.condition_code != ConditionCode.C4.value or not run.artefact_id:
                    continue
                artefact = await self.repository.get_artefact(db, run.artefact_id)
                if artefact is not None and artefact.review_status == "approved":
                    return artefact
        return None

    async def c4_pack_approved(self, *, db: AsyncSession, experiment: Experiment) -> bool:
        """Whether the teacher has approved C4 — H2 personalisation's precondition."""
        return await self._find_approved_c4_artefact(db=db, experiment=experiment) is not None

    async def _h1_c3_c4_runs(
        self, *, db: AsyncSession, experiment: Experiment
    ) -> tuple[ExperimentConditionRun | None, ExperimentConditionRun | None]:
        """The latest C3 + C4 condition runs for the experiment's H1 execution(s)."""
        c3_run: ExperimentConditionRun | None = None
        c4_run: ExperimentConditionRun | None = None
        for execution in await self.repository.list_executions_for_experiment(db, experiment.id):
            if execution.hypothesis != Hypothesis.H1.value:
                continue
            for run in await self.repository.list_condition_runs(db, execution.id):
                if run.condition_code == ConditionCode.C3.value:
                    c3_run = run
                elif run.condition_code == ConditionCode.C4.value:
                    c4_run = run
        return c3_run, c4_run

    async def record_c4_governance_decision(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        teacher_decision: str,
        issue_category: str | None = None,
        teacher_comment: str | None = None,
        regeneration_count: int = 0,
        changed: bool = False,
        review_time_seconds: int | None = None,
        decided_by: str | None = None,
    ) -> C4GovernanceDecision:
        """Record a teacher's C4 governance decision and drive the C4 teacher gate.

        The decision IS the C4 review gate: ``accepted`` approves the C4 artefact
        (unblocking H2), ``rejected`` rejects it. The structured record is kept as
        descriptive governance evidence, separate from the H1 rater score.
        """
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        c3_run, c4_run = await self._h1_c3_c4_runs(db=db, experiment=experiment)
        decision = C4GovernanceDecision(
            decision_id=new_public_id(PublicIdPrefix.C4_GOVERNANCE_DECISION),
            experiment_db_id=experiment.id,
            experiment_condition_run_id=(
                c4_run.experiment_condition_run_id if c4_run is not None else None
            ),
            lesson_id=experiment.plan_version_id,
            c3_pack_id=c3_run.artefact_id if c3_run is not None else None,
            final_pack_id=c4_run.artefact_id if c4_run is not None else None,
            teacher_decision=teacher_decision,
            regeneration_count=regeneration_count,
            issue_category=issue_category,
            teacher_comment=teacher_comment,
            changed=changed,
            review_time_seconds=review_time_seconds,
            decided_by=decided_by,
        )
        saved = await self.repository.save_c4_governance_decision(db, decision)
        if c4_run is not None and c4_run.artefact_id:
            if teacher_decision in ("accepted", "accepted_after_regeneration"):
                await self.repository.set_artefact_review_status(
                    db,
                    artefact_id=c4_run.artefact_id,
                    review_status="approved",
                    reviewed_by=decided_by,
                )
            elif teacher_decision == "rejected":
                await self.repository.set_artefact_review_status(
                    db,
                    artefact_id=c4_run.artefact_id,
                    review_status="rejected",
                    reviewed_by=decided_by,
                )
        return saved

    async def c4_governance_summary(self, *, db: AsyncSession, experiment_id: str) -> JsonObject:
        """Descriptive C4 governance aggregations for the dashboard (not H1 scoring)."""
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        decisions = await self.repository.list_c4_governance_decisions(
            db, experiment_db_ids=[experiment.id]
        )
        total = len(decisions)
        by_decision: dict[str, int] = {}
        by_issue: dict[str, int] = {}
        for decision in decisions:
            by_decision[decision.teacher_decision] = (
                by_decision.get(decision.teacher_decision, 0) + 1
            )
            if decision.issue_category:
                by_issue[decision.issue_category] = by_issue.get(decision.issue_category, 0) + 1
        accepted = by_decision.get("accepted", 0) + by_decision.get(
            "accepted_after_regeneration", 0
        )
        review_times = [
            d.review_time_seconds for d in decisions if d.review_time_seconds is not None
        ]
        changed_count = sum(1 for d in decisions if d.changed)
        return {
            "experiment_id": experiment.experiment_id,
            "total": total,
            "by_decision": by_decision,
            "by_issue_category": by_issue,
            "approval_rate": (accepted / total) if total else 0.0,
            "regeneration_requested_rate": (by_decision.get("regenerate", 0) / total)
            if total
            else 0.0,
            "rejection_rate": (by_decision.get("rejected", 0) / total) if total else 0.0,
            "total_regenerations": sum(d.regeneration_count for d in decisions),
            "changed_count": changed_count,
            "unchanged_count": total - changed_count,
            "mean_review_time_seconds": (
                sum(review_times) / len(review_times) if review_times else None
            ),
            "decisions": [
                {
                    "decision_id": d.decision_id,
                    "teacher_decision": d.teacher_decision,
                    "issue_category": d.issue_category,
                    "regeneration_count": d.regeneration_count,
                    "changed": d.changed,
                    "review_time_seconds": d.review_time_seconds,
                    "teacher_comment": d.teacher_comment,
                    "decided_by": d.decided_by,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                }
                for d in decisions
            ],
        }

    async def _approved_c4_base(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> tuple[list[StudyPackSectionOutput], str]:
        """The teacher-approved C4 pack, recovered as H2's base sections.

        H2 personalisation builds on the **teacher-validated C4 pack** (June-5
        settled design), not the auto-approved C3 pack. Raises if no approved C4
        artefact exists yet — the C4 teacher gate is H2's readiness precondition.
        """
        from app.domains.experiments.study_pack.artefact_adapter import (
            review_pack_manifest_to_sections,
        )

        artefact = await self._find_approved_c4_artefact(db=db, experiment=experiment)
        if artefact is not None:
            sections = review_pack_manifest_to_sections(
                _json_object_or_none(artefact.manifest_json) or {}
            )
            if sections:
                return sections, f"c4-base:{artefact.artefact_id}"
        raise ExperimentApplicationError(409, "h2_requires_approved_c4_base")

    async def run_h2_conditioned(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
    ) -> None:
        """Spec-faithful H2: the teacher-approved C4 base pack, then P0 (reuse) + P1
        (objective-indexed personalisation) per selected focal learner."""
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
        # The teacher-validated C4 base pack, shared by every focal learner's P0
        # (reuse) and P1 (personalise). Raises h2_requires_approved_c4_base if the
        # teacher has not yet approved C4 — that gate is H2's precondition.
        base_sections, base_pack_id = await self._approved_c4_base(db=db, experiment=experiment)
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
                base_sections=base_sections,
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
            workspace.term_class_subject.term if workspace.term_class_subject is not None else None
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
