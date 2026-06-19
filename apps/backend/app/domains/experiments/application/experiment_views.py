"""View builders for the experiments transport layer (dashboard DTOs).

Owns the per-handler orchestration that used to live inline in
``experiments/api/routes.py``: fetch the relevant rows via the repo port,
compute readiness + the hypothesis summary, render the focal candidates, and
assemble the ``ExperimentResponse`` / ``ExperimentDetailResponse`` /
``ExperimentExecutionResponse`` DTOs the API returns.

Each ``build_*_view`` is the orchestration the route was previously doing
inline through ``service.repository.*`` reach-throughs and inline policy
helpers. After this module the transport layer just selects an endpoint,
parses request DTOs, and delegates.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable
from typing import TypeVar

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.evaluation.infrastructure.models import EvaluationPacket
from app.domains.experiments.api.schemas import (
    EvaluationPacketResponse,
    ExperimentApprovedVersionResponse,
    ExperimentConditionRunResponse,
    ExperimentDetailResponse,
    ExperimentExecutionResponse,
    ExperimentFocalCaseResponse,
    ExperimentFocalLearnerOptionResponse,
    ExperimentHypothesisSummaryResponse,
    ExperimentLessonOptionResponse,
    ExperimentReadinessResponse,
    ExperimentResponse,
    ExperimentWorkspaceOptionResponse,
)
from app.domains.experiments.application import experiment_naming
from app.domains.experiments.application.c4_governance_service import (
    C4GovernanceApplicationService,
)
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_service import ExecutionApplicationService
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContext,
    ExperimentContextApplicationService,
    ExperimentFocalLearnerCandidate,
)
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.application.results_summary_service import (
    ResultsSummaryApplicationService,
)
from app.domains.experiments.domain import (
    ConditionCode,
    ExperimentLifecycleStatus,
    FocalCaseType,
    Hypothesis,
    PacketStatus,
)
from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learner_state import LearnerStateService
from app.domains.learner_state.domain.models import misconception_codes_for_snapshot

_T = TypeVar("_T")
_R = TypeVar("_R")


def _opt(value: _T | None, project: Callable[[_T], _R]) -> _R | None:
    """Apply ``project`` when ``value`` is present, else ``None`` (safe navigation)."""
    return None if value is None else project(value)


# Hypothesis-keyed readiness-flag registry — replaces
# ``readiness.h1_ready if hyp == H1 else readiness.h2_ready`` ternaries.
_READY_FLAG_BY_HYPOTHESIS: dict[Hypothesis, Callable[[ExperimentReadinessResponse], bool]] = {
    Hypothesis.H1: lambda r: r.h1_ready,
    Hypothesis.H2: lambda r: r.h2_ready,
}


def matches_experiment_query(experiment: ExperimentResponse, query: str) -> bool:
    """Whether a normalised search query matches one of the experiment's display fields."""
    normalized = query.strip().lower()
    haystack = " ".join(
        value.lower()
        for value in [
            experiment.experiment_code,
            experiment.lesson_title or "",
            experiment.lesson_subtitle or "",
            experiment.workspace_name or "",
            experiment.school_name or "",
            experiment.class_name or "",
            experiment.teacher_name or "",
            experiment.subject_name or "",
            experiment.baseline_version_label or "",
        ]
        if value
    )
    return normalized in haystack


class ExperimentViewBuilder:
    """Own the dashboard-DTO assembly for the experiments domain."""

    def __init__(
        self,
        repository: ExperimentRepositoryPort | None = None,
        learner_state_service: LearnerStateService | None = None,
    ) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()
        self.learner_state_service = learner_state_service or LearnerStateService()
        # All collaborators share the same repo so the seam stays one composition root.
        self._context = ExperimentContextApplicationService(self.repository)
        self._executions = ExecutionApplicationService(self.repository, self.learner_state_service)
        self._c4 = C4GovernanceApplicationService(self.repository)

    # ===== Per-experiment view =====

    async def build_experiment_view(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> tuple[ExperimentResponse, list[ExperimentFocalLearnerOptionResponse]]:
        """Assemble the ``ExperimentResponse`` + selected-focal-learner DTOs for the dashboard."""
        context = await self._context.get_experiment_context(db=db, experiment=experiment)
        executions = await self._synced_executions(db=db, experiment=experiment)
        selected_focal_learners = await self._selected_focal_learner_responses(
            db=db, experiment=experiment
        )
        c4_artefact = await self._c4.current_c4_artefact(db=db, experiment=experiment)
        readiness = self._readiness_response(
            experiment=experiment,
            context=context,
            selected_focal_learners=selected_focal_learners,
            base_pack_artefact_id=c4_artefact.artefact_id if c4_artefact is not None else None,
            base_pack_approved=(
                c4_artefact is not None
                and c4_artefact.review_status == ArtefactReviewStatus.APPROVED
            ),
        )
        response = self._assemble_experiment_response(
            experiment=experiment,
            context=context,
            executions=executions,
            readiness=readiness,
        )
        return response, selected_focal_learners

    async def build_experiment_detail_view(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> ExperimentDetailResponse:
        """Assemble the ``ExperimentDetailResponse`` for the GET ``/{experiment_id}`` handler."""
        executions = await self._synced_executions(db=db, experiment=experiment)
        execution_payloads = [
            await self._execution_payload(
                db=db,
                experiment_id=experiment.experiment_id,
                execution=execution,
            )
            for execution in executions
        ]
        latest_summary = None
        if executions:
            latest_summary = await ResultsSummaryApplicationService(
                self.repository
            ).build_results_summary(db=db, execution_id=executions[0].execution_id)
        experiment_response, selected_focal_learners = await self.build_experiment_view(
            db=db, experiment=experiment
        )
        await self._annotate_evaluation_mode(
            db=db, experiment=experiment, experiment_response=experiment_response
        )
        await self._annotate_investigation_parent(
            db=db, experiment=experiment, experiment_response=experiment_response
        )
        focal_learner_candidates = [
            _focal_candidate_response(candidate)
            for candidate in await self._context.list_focal_learner_candidates(
                db=db, experiment=experiment
            )
        ]
        return ExperimentDetailResponse(
            experiment=experiment_response,
            executions=execution_payloads,
            focal_learner_candidates=focal_learner_candidates,
            selected_focal_learners=selected_focal_learners,
            latest_summary=latest_summary,
        )

    # ===== Per-execution view =====

    async def build_execution_detail_view(
        self,
        *,
        db: AsyncSession,
        execution_id: str,
    ) -> ExperimentExecutionResponse:
        """Fetch one execution + its rows + render the ``ExperimentExecutionResponse``."""
        execution = await self._executions.get_execution(db=db, execution_id=execution_id)
        execution = await self._executions.sync_execution_progress(db=db, execution=execution)
        experiment = await self.repository.get_experiment_by_db_id(db, execution.experiment_db_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        return await self._execution_payload(
            db=db, experiment_id=experiment.experiment_id, execution=execution
        )

    async def build_execution_view_for(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        execution: ExperimentExecution,
    ) -> ExperimentExecutionResponse:
        """Build the execution-detail view from an execution already in hand (variant of ``build_execution_detail_view``)."""  # noqa: E501
        return await self._execution_payload(
            db=db, experiment_id=experiment_id, execution=execution
        )

    # ===== List-endpoint view builders =====

    async def list_experiment_views(
        self,
        *,
        db: AsyncSession,
        filters: ExperimentListFilters,
    ) -> list[ExperimentResponse]:
        """Fetch + render every matching experiment via one batched prefetch.

        Replaces an N+1 fan-out (each experiment used to trigger ~10 queries
        via ``build_experiment_view``) with a constant number of ``IN(...)``
        batched lookups in ``experiment_list_prefetch.prefetch_for_list``,
        followed by pure in-memory assembly per experiment.

        The single-experiment ``build_experiment_view`` path is unchanged —
        the detail endpoint still uses it.
        """
        from app.domains.experiments.application.experiment_list_prefetch import (
            build_experiment_context_from_prefetch,
            c4_artefact_from_prefetch,
            executions_for_experiment_from_prefetch,
            prefetch_for_list,
            selected_focal_learner_candidates_from_prefetch,
        )
        from app.domains.experiments.application.service import ExperimentApplicationService

        experiments = await ExperimentApplicationService(self.repository).list_experiments(
            db=db, filters=filters
        )
        modes = await self.repository.evaluation_modes_for_experiments(
            db, [experiment.id for experiment in experiments]
        )
        prefetch = await prefetch_for_list(
            repository=self.repository, db=db, experiments=experiments
        )
        responses: list[ExperimentResponse] = []
        for experiment in experiments:
            context = build_experiment_context_from_prefetch(experiment, prefetch)
            if context is None:
                continue
            executions = executions_for_experiment_from_prefetch(experiment, prefetch)
            selected_focal_candidates = selected_focal_learner_candidates_from_prefetch(
                experiment, prefetch
            )
            selected_focal_learners = [
                _focal_candidate_response(candidate) for candidate in selected_focal_candidates
            ]
            c4_artefact = c4_artefact_from_prefetch(experiment, prefetch)
            readiness = self._readiness_response(
                experiment=experiment,
                context=context,
                selected_focal_learners=selected_focal_learners,
                base_pack_artefact_id=(
                    c4_artefact.artefact_id if c4_artefact is not None else None
                ),
                base_pack_approved=(
                    c4_artefact is not None
                    and c4_artefact.review_status == ArtefactReviewStatus.APPROVED
                ),
            )
            response = self._assemble_experiment_response(
                experiment=experiment,
                context=context,
                executions=executions,
                readiness=readiness,
            )
            response.evaluation_mode = modes.get(experiment.id)
            responses.append(response)
        if filters.query is None or not filters.query.strip():
            return responses
        return [
            response for response in responses if matches_experiment_query(response, filters.query)
        ]

    async def list_workspace_options(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID | None,
        teacher_id: uuid.UUID | None = None,
    ) -> list[ExperimentWorkspaceOptionResponse]:
        """Render the workspace catalog as option DTOs (drops incomplete workspaces).

        When ``teacher_id`` is provided, only workspaces taught by that user are
        returned — the actor-derived scope filter for non-researcher callers.
        """
        workspaces = await self._context.list_workspace_options(db=db, school_id=school_id)
        responses: list[ExperimentWorkspaceOptionResponse] = []
        for workspace in workspaces:
            if workspace.term_class_subject is None or workspace.term_class_subject.course is None:
                continue
            classroom = workspace.term_class_subject.classroom
            school = classroom.school if classroom is not None else None
            course = workspace.term_class_subject.course
            subject = course.subject
            grade_level = course.grade_level
            teacher = workspace.teacher
            if (
                classroom is None
                or school is None
                or subject is None
                or grade_level is None
                or teacher is None
            ):
                continue
            if teacher_id is not None and teacher.id != teacher_id:
                continue
            responses.append(
                ExperimentWorkspaceOptionResponse(
                    teacher_workspace_id=workspace.id,
                    term_class_subject_id=workspace.term_class_subject.id,
                    school_id=school.id,
                    school_name=school.name,
                    school_code=school.code,
                    class_id=classroom.id,
                    class_name=classroom.name,
                    subject_name=subject.name,
                    subject_code=subject.code,
                    grade_level=grade_level.name,
                    term=workspace.term_class_subject.term,
                    academic_year=workspace.term_class_subject.year,
                    teacher_id=teacher.id,
                    teacher_name=teacher.full_name,
                    workspace_name=experiment_naming.workspace_name(workspace),
                    is_primary=workspace.is_primary,
                )
            )
        return responses

    async def list_workspace_lesson_options(
        self,
        *,
        db: AsyncSession,
        workspace_id: uuid.UUID,
    ) -> list[ExperimentLessonOptionResponse]:
        """Lessons for a workspace + the under-research flag, rendered as option DTOs."""
        lessons = await self._context.list_workspace_lessons(db=db, workspace_id=workspace_id)
        under_study = await self.repository.list_lesson_period_ids_with_experiments(
            db, teacher_workspace_id=workspace_id
        )
        return [
            ExperimentLessonOptionResponse(
                lesson_period_id=candidate.lesson_period.id,
                week_number=candidate.lesson_period.scheme_of_work.week_number,
                period_number=candidate.lesson_period.period_number,
                lesson_title=(
                    candidate.lesson_period.title
                    or (
                        candidate.lesson_period.subtopic.title
                        if candidate.lesson_period.subtopic
                        else "Lesson"
                    )
                ),
                lesson_subtitle=(
                    candidate.lesson_period.subtopic.title
                    if candidate.lesson_period.subtopic
                    else None
                ),
                approved_version_count=len(candidate.approved_versions),
                latest_approved_version_id=(
                    candidate.approved_versions[0][0].version_id
                    if candidate.approved_versions
                    else None
                ),
                latest_approved_version_label=(
                    experiment_naming.baseline_version_label(candidate.approved_versions[0][0])
                    if candidate.approved_versions
                    else None
                ),
                under_research_study=candidate.lesson_period.id in under_study,
            )
            for candidate in lessons
        ]

    async def list_workspace_lesson_approved_versions(
        self,
        *,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        lesson_period_id: uuid.UUID,
    ) -> list[ExperimentApprovedVersionResponse]:
        """Approved versions for a workspace+lesson, rendered as the API response DTO."""
        versions = await self._context.list_approved_versions_for_workspace_lesson(
            db=db,
            workspace_id=workspace_id,
            lesson_period_id=lesson_period_id,
        )
        return [
            ExperimentApprovedVersionResponse(
                plan_id=lesson_plan.plan_id,
                plan_version_id=plan_version.version_id,
                lesson_period_id=lesson_period.id,
                lesson_title=lesson_period.title
                or (lesson_period.subtopic.title if lesson_period.subtopic else lesson_plan.title),
                lesson_subtitle=lesson_period.subtopic.title if lesson_period.subtopic else None,
                version_label=experiment_naming.baseline_version_label(plan_version),
                approved_at=plan_version.approved_at,
                approved_by=plan_version.approved_by,
            )
            for plan_version, lesson_plan, lesson_period in versions
        ]

    # ===== Synthetic-trigger preconditions =====

    async def resolve_synthetic_students_context(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> tuple[str, str | None]:
        """Verify the synthetic-students precondition and return ``(plan_version_id, class_id)``.

        Raises ``ExperimentApplicationError(409)`` if the class-level base pack is not
        approved yet (synthetic students must answer a teacher-approved diagnostic).
        """
        context = await self._context.get_experiment_context(db=db, experiment=experiment)
        if experiment.plan_version_id is None:
            raise ExperimentApplicationError(409, "experiment_plan_not_authored")
        # The base pack is the teacher-validated C4 condition-run artefact — gate on
        # its approval, not the auto-approved C3 (which would let students answer an
        # unvalidated diagnostic).
        if not await self._c4.c4_pack_approved(db=db, experiment=experiment):
            raise ExperimentApplicationError(
                409, "Approve the class-level base pack before running synthetic students."
            )
        tcs = context.workspace.term_class_subject
        class_id = str(tcs.class_id) if tcs is not None and tcs.class_id is not None else None
        return experiment.plan_version_id, class_id

    # ===== Annotation helpers (read-side dashboard-only state) =====

    async def _annotate_evaluation_mode(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
        experiment_response: ExperimentResponse,
    ) -> None:
        """Look up the evaluation mode for this experiment and attach it to the response."""
        modes = await self.repository.evaluation_modes_for_experiments(db, [experiment.id])
        experiment_response.evaluation_mode = modes.get(experiment.id)

    async def _annotate_investigation_parent(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
        experiment_response: ExperimentResponse,
    ) -> None:
        """Attach the parent study's id + code (every experiment has one)."""
        parent = await self.repository.get_investigation_by_db_id(
            db, experiment.investigation_db_id
        )
        if parent is not None:
            experiment_response.investigation_id = parent.investigation_id
            experiment_response.investigation_code = parent.investigation_code

    # ===== Private orchestration =====

    async def _synced_executions(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> list[ExperimentExecution]:
        """List executions for an experiment, syncing each one's progress in place."""
        return [
            await self._executions.sync_execution_progress(db=db, execution=execution)
            for execution in await self.repository.list_executions_for_experiment(db, experiment.id)
        ]

    async def _selected_focal_learner_responses(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> list[ExperimentFocalLearnerOptionResponse]:
        """Resolve the experiment's selected focal learners + render each as a response."""
        return [
            _focal_candidate_response(candidate)
            for candidate in await self._context.list_selected_focal_learner_candidates(
                db=db, experiment=experiment
            )
        ]

    async def _execution_payload(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        execution: ExperimentExecution,
    ) -> ExperimentExecutionResponse:
        """Fetch an execution's rows (runs + focal cases + packets) and render the response."""
        condition_runs = await self.repository.list_condition_runs(db, execution.id)
        focal_cases = await self.repository.list_focal_cases(db, execution.id)
        packets = await self.repository.list_packets(db, execution.id)
        # Each run's current pack id, resolved via the back-pointer (one query).
        packs = await self.repository.current_artefacts_by_condition_run(
            db, [run.experiment_condition_run_id for run in condition_runs]
        )
        pack_ids = {run_id: artefact.artefact_id for run_id, artefact in packs.items()}
        return _execution_response(
            experiment_id=experiment_id,
            execution=execution,
            condition_runs=condition_runs,
            focal_cases=focal_cases,
            packets=packets,
            pack_ids=pack_ids,
        )

    # ===== Readiness + hypothesis-summary policy (moved out of the route) =====

    @staticmethod
    def _readiness_response(
        *,
        experiment: Experiment,
        context: ExperimentContext,
        selected_focal_learners: list[ExperimentFocalLearnerOptionResponse],
        base_pack_artefact_id: str | None,
        base_pack_approved: bool,
    ) -> ExperimentReadinessResponse:
        """Compute the readiness flags for one experiment (h1/h2 ready + supporting flags).

        The base pack is the C4 condition-run artefact (the single source of truth):
        it is *ready* once H1 has generated it (``base_pack_artefact_id`` present) and
        *approved* once the teacher has validated it. H2 personalises that
        teacher-validated C4 pack, so it gates on ``base_pack_approved``.
        """
        focal_learner_count = len(experiment.focal_learner_ids or [])
        selected_focal_count = len(selected_focal_learners)
        # No experiment plan yet → not approved → every downstream phase pending.
        lesson_approved = (
            context.plan_version is not None
            and context.plan_version.status == PlanVersionStatus.APPROVED
        )
        base_pack_ready = base_pack_artefact_id is not None
        learner_evidence_ready = context.diagnostic_count > 0
        h2_ready = (
            base_pack_approved
            and learner_evidence_ready
            and focal_learner_count > 0
            and focal_learner_count == selected_focal_count
        )
        return ExperimentReadinessResponse(
            lesson_approved=lesson_approved,
            baseline_selected=True,
            h1_ready=lesson_approved,
            base_pack_ready=base_pack_ready,
            base_pack_approved=base_pack_approved,
            base_pack_artefact_id=base_pack_artefact_id,
            learner_evidence_ready=learner_evidence_ready,
            h2_ready=h2_ready,
        )

    @staticmethod
    def _hypothesis_summary_response(
        *,
        readiness: ExperimentReadinessResponse,
        executions: list[ExperimentExecution],
        hypothesis: Hypothesis,
    ) -> ExperimentHypothesisSummaryResponse:
        """Roll up one hypothesis' executions into the dashboard summary DTO."""
        filtered = [
            execution for execution in executions if execution.hypothesis == hypothesis.value
        ]
        latest = filtered[0] if filtered else None
        return ExperimentHypothesisSummaryResponse(
            ready=_READY_FLAG_BY_HYPOTHESIS[hypothesis](readiness),
            execution_count=len(filtered),
            latest_execution_id=None if latest is None else latest.execution_id,
            latest_execution_status=None if latest is None else latest.status,
            latest_attempt_number=None if latest is None else latest.attempt_number,
        )

    def _assemble_experiment_response(
        self,
        *,
        experiment: Experiment,
        context: ExperimentContext,
        executions: list[ExperimentExecution],
        readiness: ExperimentReadinessResponse,
    ) -> ExperimentResponse:
        """Assemble the big ``ExperimentResponse`` from the resolved context + executions."""
        tcs = context.workspace.term_class_subject
        classroom = _opt(tcs, lambda t: t.classroom)
        school = _opt(classroom, lambda c: c.school)
        teacher = context.workspace.teacher
        course = _opt(tcs, lambda t: t.course)
        latest_execution = executions[0] if executions else None
        hypothesis_value = _opt(latest_execution, lambda e: Hypothesis(e.hypothesis))
        return ExperimentResponse(
            experiment_id=experiment.experiment_id,
            experiment_code=experiment.experiment_code,
            teacher_workspace_id=experiment.teacher_workspace_id,
            workspace_name=context.workspace_name,
            teacher_id=_opt(teacher, lambda t: t.id),
            teacher_name=_opt(teacher, lambda t: t.full_name),
            school_id=_opt(school, lambda s: s.id),
            school_name=_opt(school, lambda s: s.name),
            school_code=_opt(school, lambda s: s.code),
            class_id=_opt(classroom, lambda c: c.id),
            class_name=_opt(classroom, lambda c: c.name),
            subject_name=_opt(course, lambda c: c.subject.name if c.subject is not None else None),
            subject_code=_opt(course, lambda c: c.subject.code if c.subject is not None else None),
            grade_level=_opt(
                course, lambda c: c.grade_level.name if c.grade_level is not None else None
            ),
            term=_opt(tcs, lambda t: t.term),
            academic_year=_opt(tcs, lambda t: t.year),
            plan_version_id=experiment.plan_version_id,
            baseline_version_label=context.baseline_version_label,
            baseline_approved_by=getattr(context.plan_version, "approved_by", None),
            lesson_period_id=_opt(context.lesson_period, lambda lp: lp.id),
            lesson_title=context.lesson_title,
            lesson_subtitle=context.lesson_subtitle,
            learner_count=context.learner_count,
            diagnostic_count=context.diagnostic_count,
            focal_learner_count=len(experiment.focal_learner_ids or []),
            readiness=readiness,
            h1_summary=self._hypothesis_summary_response(
                readiness=readiness, executions=executions, hypothesis=Hypothesis.H1
            ),
            h2_summary=self._hypothesis_summary_response(
                readiness=readiness, executions=executions, hypothesis=Hypothesis.H2
            ),
            hypothesis=hypothesis_value,
            status=latest_execution.status if latest_execution is not None else "created",
            lifecycle_status=(
                getattr(experiment, "lifecycle_status", None) or ExperimentLifecycleStatus.ACTIVE
            ),
            ended_at=getattr(experiment, "ended_at", None),
            ended_by=getattr(experiment, "ended_by", None),
            is_sandbox=bool(getattr(experiment, "is_sandbox", False)),
            execution_count=len(executions),
            latest_execution_status=_opt(latest_execution, lambda e: e.status),
            created_at=experiment.created_at,
        )


# ===== Module-level DTO mappers (used by ExperimentViewBuilder + the route) =====


def render_evaluation_packet_response(packet: EvaluationPacket) -> EvaluationPacketResponse:
    """Render an ``EvaluationPacket`` ORM row to the API ``EvaluationPacketResponse`` DTO."""
    return EvaluationPacketResponse(
        evaluation_packet_id=packet.evaluation_packet_id,
        packet_code=packet.packet_code,
        hypothesis=Hypothesis(packet.hypothesis),
        status=PacketStatus(packet.status),
        primary_condition_run_id=packet.primary_condition_run_id,
        experiment_focal_case_id=packet.experiment_focal_case_id,
        export_refs=packet.export_refs,
        condition_run_ids=list(packet.condition_run_ids),
    )


def _focal_candidate_response(
    candidate: ExperimentFocalLearnerCandidate,
) -> ExperimentFocalLearnerOptionResponse:
    """Render a focal-learner candidate to the API option DTO."""
    return ExperimentFocalLearnerOptionResponse(
        learner_id=candidate.learner.student_id,
        learner_name=candidate.learner.full_name,
        latest_diagnostic_id=(
            candidate.diagnostic.diagnostic_id if candidate.diagnostic is not None else None
        ),
        has_evidence=candidate.diagnostic is not None,
        latest_submitted_at=(
            candidate.diagnostic.created_at if candidate.diagnostic is not None else None
        ),
    )


def _execution_response(
    *,
    experiment_id: str,
    execution: ExperimentExecution,
    condition_runs: list,
    focal_cases: list,
    packets: list,
    pack_ids: dict[str, str],
) -> ExperimentExecutionResponse:
    """Render an execution + its condition runs / focal cases / packets to the response DTO.

    ``pack_ids`` maps each run's business id to its current pack artefact id
    (resolved via the back-pointer); the response's ``artefact_id`` field reads
    from it rather than a stored column on the run.
    """
    return ExperimentExecutionResponse(
        execution_id=execution.execution_id,
        experiment_id=experiment_id,
        hypothesis=Hypothesis(execution.hypothesis),
        attempt_number=execution.attempt_number,
        status=execution.status,
        runtime_snapshot=execution.runtime_snapshot,
        error_message=execution.error_message,
        error_category=execution.error_category,
        created_at=execution.created_at,
        updated_at=execution.updated_at,
        condition_runs=[
            ExperimentConditionRunResponse(
                experiment_condition_run_id=run.experiment_condition_run_id,
                hypothesis=Hypothesis(run.hypothesis),
                condition_code=ConditionCode(run.condition_code),
                learner_id=run.student_id,
                artefact_plan_id=run.artefact_plan_id,
                artefact_build_job_id=run.artefact_build_job_id,
                artefact_id=pack_ids.get(run.experiment_condition_run_id),
                status=run.status,
                error_message=run.error_message,
            )
            for run in condition_runs
        ],
        focal_cases=[
            ExperimentFocalCaseResponse(
                experiment_focal_case_id=focal_case.experiment_focal_case_id,
                learner_id=focal_case.student_id,
                focal_case_type=FocalCaseType(focal_case.focal_case_type),
                misconception_codes=misconception_codes_for_snapshot(
                    focal_case.learner_state_snapshot
                ),
                learner_state_snapshot=focal_case.learner_state_snapshot,
                selection_metadata=focal_case.selection_metadata,
            )
            for focal_case in focal_cases
        ],
        packets=[render_evaluation_packet_response(packet) for packet in packets],
    )
