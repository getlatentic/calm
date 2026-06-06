from __future__ import annotations

import uuid
from collections.abc import Callable
from typing import NoReturn, TypeVar

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.experiments.api.schemas import (
    C4GovernanceDecisionRequest,
    EvaluationPacketExportResponse,
    EvaluationPacketResponse,
    ExperimentApprovedVersionResponse,
    ExperimentConditionRunResponse,
    ExperimentCreateRequest,
    ExperimentDetailResponse,
    ExperimentEndRequest,
    ExperimentExecutionCreateRequest,
    ExperimentExecutionResponse,
    ExperimentFocalCaseResponse,
    ExperimentFocalLearnerOptionResponse,
    ExperimentFocalLearnerSelectionResponse,
    ExperimentFocalLearnerUpdateRequest,
    ExperimentHypothesisSummaryResponse,
    ExperimentLessonOptionResponse,
    ExperimentReadinessResponse,
    ExperimentResponse,
    ExperimentStoryResponse,
    ExperimentWorkspaceOptionResponse,
)
from app.domains.experiments.application import experiment_naming
from app.domains.experiments.application.c4_governance_service import (
    C4GovernanceApplicationService,
)
from app.domains.experiments.application.corpus_progress import corpus_channel
from app.domains.experiments.application.execution_service import (
    ExecutionApplicationService,
)
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContext,
    ExperimentContextApplicationService,
    ExperimentFocalLearnerCandidate,
)
from app.domains.experiments.application.experiment_story_service import (
    ExperimentStoryApplicationService,
)
from app.domains.experiments.application.packet_export_service import (
    PacketExportApplicationService,
)
from app.domains.experiments.application.result_schemas import C4GovernanceSummary
from app.domains.experiments.application.results_summary_service import (
    ResultsSummaryApplicationService,
)
from app.domains.experiments.application.service import (
    ExperimentApplicationError,
    ExperimentApplicationService,
)
from app.domains.experiments.application.synthetic_progress import synthetic_channel
from app.domains.experiments.domain.types import (
    ConditionCode,
    ExecutionStatus,
    FocalCaseType,
    Hypothesis,
    PacketStatus,
)
from app.infra.redis_client import get_async_redis_client
from app.shared.auth import Actor, require_research_manager
from app.shared.json_types import JsonObject

router = APIRouter(prefix="/experiments", tags=["experiments"])


def _raise_http_error(error: ExperimentApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


_T = TypeVar("_T")
_R = TypeVar("_R")


def _opt(value: _T | None, project: Callable[[_T], _R]) -> _R | None:
    """Apply ``project`` when ``value`` is present, else ``None`` (safe navigation)."""
    return None if value is None else project(value)


def _focal_candidate_response(
    candidate: ExperimentFocalLearnerCandidate,
) -> ExperimentFocalLearnerOptionResponse:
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


def _readiness_response(
    experiment,
    context: ExperimentContext,
    selected_focal_learners: list[ExperimentFocalLearnerOptionResponse],
    c4_pack_approved: bool,
) -> ExperimentReadinessResponse:
    focal_learner_count = len(experiment.focal_learner_ids_json or [])
    selected_focal_count = len(selected_focal_learners)
    lesson_approved = context.plan_version.status == "approved"
    base_pack_ready = context.base_pack_ready
    learner_evidence_ready = context.diagnostic_count > 0
    # H2 personalises the teacher-validated C4 pack, so it is ready only once the
    # teacher has approved C4 (June-5 settled design).
    h2_ready = (
        c4_pack_approved
        and learner_evidence_ready
        and focal_learner_count > 0
        and focal_learner_count == selected_focal_count
    )
    return ExperimentReadinessResponse(
        lesson_approved=lesson_approved,
        baseline_selected=True,
        h1_ready=lesson_approved,
        base_pack_ready=base_pack_ready,
        base_pack_approved=c4_pack_approved,
        learner_evidence_ready=learner_evidence_ready,
        h2_ready=h2_ready,
    )


def _hypothesis_summary_response(
    *,
    readiness: ExperimentReadinessResponse,
    executions,
    hypothesis: Hypothesis,
) -> ExperimentHypothesisSummaryResponse:
    filtered = [execution for execution in executions if execution.hypothesis == hypothesis.value]
    latest = filtered[0] if filtered else None
    return ExperimentHypothesisSummaryResponse(
        ready=readiness.h1_ready if hypothesis == Hypothesis.H1 else readiness.h2_ready,
        execution_count=len(filtered),
        latest_execution_id=None if latest is None else latest.execution_id,
        latest_execution_status=None if latest is None else latest.status,
        latest_attempt_number=None if latest is None else latest.attempt_number,
    )


async def _experiment_response(
    service: ExperimentApplicationService,
    db: AsyncSession,
    experiment,
) -> tuple[ExperimentResponse, list[ExperimentFocalLearnerOptionResponse]]:
    context = await ExperimentContextApplicationService(service.repository).get_experiment_context(
        db=db, experiment=experiment
    )
    executions = [
        await ExecutionApplicationService(
            service.repository, service.learner_state_service
        ).sync_execution_progress(db=db, execution=execution)
        for execution in await service.repository.list_executions_for_experiment(db, experiment.id)
    ]
    latest_execution = executions[0] if executions else None
    selected_focal_learners = [
        _focal_candidate_response(candidate)
        for candidate in await ExperimentContextApplicationService(
            service.repository
        ).list_selected_focal_learner_candidates(
            db=db,
            experiment=experiment,
        )
    ]

    tcs = context.workspace.term_class_subject
    classroom = _opt(tcs, lambda t: t.classroom)
    school = _opt(classroom, lambda c: c.school)
    teacher = context.workspace.teacher
    course = _opt(tcs, lambda t: t.course)
    hypothesis_value = _opt(latest_execution, lambda e: Hypothesis(e.hypothesis))

    c4_pack_approved = await C4GovernanceApplicationService().c4_pack_approved(
        db=db, experiment=experiment
    )
    readiness = _readiness_response(
        experiment,
        context,
        selected_focal_learners,
        c4_pack_approved,
    )

    return (
        ExperimentResponse(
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
            lesson_period_id=_opt(context.lesson_period, lambda lp: lp.id),
            lesson_title=context.lesson_title,
            lesson_subtitle=context.lesson_subtitle,
            learner_count=context.learner_count,
            diagnostic_count=context.diagnostic_count,
            focal_learner_count=len(experiment.focal_learner_ids_json or []),
            readiness=readiness,
            h1_summary=_hypothesis_summary_response(
                readiness=readiness,
                executions=executions,
                hypothesis=Hypothesis.H1,
            ),
            h2_summary=_hypothesis_summary_response(
                readiness=readiness,
                executions=executions,
                hypothesis=Hypothesis.H2,
            ),
            hypothesis=hypothesis_value,
            status=latest_execution.status if latest_execution is not None else "created",
            lifecycle_status=getattr(experiment, "lifecycle_status", "active") or "active",
            ended_at=getattr(experiment, "ended_at", None),
            ended_by=getattr(experiment, "ended_by", None),
            execution_count=len(executions),
            latest_execution_status=_opt(latest_execution, lambda e: e.status),
            created_at=experiment.created_at,
        ),
        selected_focal_learners,
    )


def _execution_response(
    experiment_id: str,
    execution,
    *,
    condition_runs,
    focal_cases,
    packets,
) -> ExperimentExecutionResponse:
    return ExperimentExecutionResponse(
        execution_id=execution.execution_id,
        experiment_id=experiment_id,
        hypothesis=Hypothesis(execution.hypothesis),
        attempt_number=execution.attempt_number,
        status=ExecutionStatus(execution.status),
        runtime_snapshot=execution.runtime_snapshot_json,
        error_message=execution.error_message,
        created_at=execution.created_at,
        updated_at=execution.updated_at,
        condition_runs=[
            ExperimentConditionRunResponse(
                experiment_condition_run_id=run.experiment_condition_run_id,
                hypothesis=Hypothesis(run.hypothesis),
                condition_code=ConditionCode(run.condition_code),
                learner_id=run.learner_id,
                artefact_plan_id=run.artefact_plan_id,
                artefact_build_job_id=run.artefact_build_job_id,
                artefact_id=run.artefact_id,
                status=ExecutionStatus(run.status),
                error_message=run.error_message,
            )
            for run in condition_runs
        ],
        focal_cases=[
            ExperimentFocalCaseResponse(
                experiment_focal_case_id=focal_case.experiment_focal_case_id,
                learner_id=focal_case.learner_id,
                focal_case_type=FocalCaseType(focal_case.focal_case_type),
                learner_state_snapshot=focal_case.learner_state_snapshot_json,
                selection_metadata=focal_case.selection_metadata_json,
            )
            for focal_case in focal_cases
        ],
        packets=[
            EvaluationPacketResponse(
                evaluation_packet_id=packet.evaluation_packet_id,
                packet_code=packet.packet_code,
                hypothesis=Hypothesis(packet.hypothesis),
                status=PacketStatus(packet.status),
                primary_condition_run_id=packet.primary_condition_run_id,
                experiment_focal_case_id=packet.experiment_focal_case_id,
                export_refs=packet.export_refs_json,
                condition_run_ids=list(packet.condition_run_ids_json),
            )
            for packet in packets
        ],
    )


def _matches_query(experiment: ExperimentResponse, query: str) -> bool:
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


@router.get("/workspaces", response_model=list[ExperimentWorkspaceOptionResponse])
async def list_experiment_workspaces(
    school_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[ExperimentWorkspaceOptionResponse]:
    service = ExperimentApplicationService()
    workspaces = await ExperimentContextApplicationService(
        service.repository
    ).list_workspace_options(db=db, school_id=school_id)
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


@router.get(
    "/workspaces/{workspace_id}/lessons",
    response_model=list[ExperimentLessonOptionResponse],
)
async def list_workspace_lessons(
    workspace_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> list[ExperimentLessonOptionResponse]:
    service = ExperimentApplicationService()
    try:
        lessons = await ExperimentContextApplicationService(
            service.repository
        ).list_workspace_lessons(db=db, workspace_id=workspace_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    under_study = await service.repository.list_under_study_lesson_period_ids(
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
                candidate.lesson_period.subtopic.title if candidate.lesson_period.subtopic else None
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


@router.get(
    "/workspaces/{workspace_id}/lessons/{lesson_period_id}/approved-versions",
    response_model=list[ExperimentApprovedVersionResponse],
)
async def list_workspace_lesson_versions(
    workspace_id: uuid.UUID,
    lesson_period_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> list[ExperimentApprovedVersionResponse]:
    service = ExperimentApplicationService()
    try:
        versions = await ExperimentContextApplicationService(
            service.repository
        ).list_approved_versions_for_workspace_lesson(
            db=db,
            workspace_id=workspace_id,
            lesson_period_id=lesson_period_id,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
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


@router.post("", response_model=ExperimentResponse)
async def create_experiment(
    payload: ExperimentCreateRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> ExperimentResponse:
    service = ExperimentApplicationService()
    try:
        experiment = await service.create_or_get_experiment(
            db=db,
            teacher_workspace_id=payload.teacher_workspace_id,
            plan_version_id=payload.plan_version_id,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected_focal_learners = await _experiment_response(service, db, experiment)
    return response


@router.get("", response_model=list[ExperimentResponse])
async def list_experiments(
    school_id: str | None = None,
    teacher_id: str | None = None,
    teacher_workspace_id: str | None = None,
    workspace_id: str | None = None,
    plan_version_id: str | None = None,
    experiment_code: str | None = None,
    query: str | None = None,
    hypothesis: Hypothesis | None = None,
    status: str | None = None,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[ExperimentResponse]:
    service = ExperimentApplicationService()
    workspace_filter = teacher_workspace_id or workspace_id
    experiments = await service.list_experiments(
        db=db,
        school_id=None if school_id is None else uuid.UUID(school_id),
        teacher_id=None if teacher_id is None else uuid.UUID(teacher_id),
        workspace_id=None if workspace_filter is None else uuid.UUID(workspace_filter),
        plan_version_id=plan_version_id,
        experiment_code=experiment_code,
        hypothesis=hypothesis,
        status=status,
        limit=limit,
    )
    modes = await service.repository.evaluation_modes_for_experiments(
        db, [experiment.id for experiment in experiments]
    )
    responses = []
    for experiment in experiments:
        response = (await _experiment_response(service, db, experiment))[0]
        response.evaluation_mode = modes.get(experiment.id)
        responses.append(response)
    if query is None or not query.strip():
        return responses
    return [response for response in responses if _matches_query(response, query)]


@router.put(
    "/{experiment_id}/focal-learners",
    response_model=ExperimentFocalLearnerSelectionResponse,
)
async def update_focal_learners(
    experiment_id: str,
    payload: ExperimentFocalLearnerUpdateRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> ExperimentFocalLearnerSelectionResponse:
    service = ExperimentApplicationService()
    try:
        experiment = await service.update_focal_learners(
            db=db,
            experiment_id=experiment_id,
            learner_ids=payload.learner_ids,
        )
        selected = await ExperimentContextApplicationService(
            service.repository
        ).list_selected_focal_learner_candidates(
            db=db,
            experiment=experiment,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return ExperimentFocalLearnerSelectionResponse(
        experiment_id=experiment.experiment_id,
        learner_ids=list(experiment.focal_learner_ids_json or []),
        candidates=[_focal_candidate_response(candidate) for candidate in selected],
    )


@router.post("/{experiment_id}/end", response_model=ExperimentResponse)
async def end_experiment(
    experiment_id: str,
    payload: ExperimentEndRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> ExperimentResponse:
    """End a study (research-manager action) so it stops accepting new executions."""
    service = ExperimentApplicationService()
    try:
        experiment = await service.end_experiment(
            db=db, experiment_id=experiment_id, ended_by=payload.ended_by
        )
        response, _selected = await _experiment_response(service, db, experiment)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return response


@router.post("/{experiment_id}/c4-governance", response_model=C4GovernanceSummary)
async def record_c4_governance(
    experiment_id: str,
    payload: C4GovernanceDecisionRequest,
    db: AsyncSession = Depends(get_db),
    actor: Actor = Depends(require_research_manager),
) -> C4GovernanceSummary:
    """Record a teacher's C4 governance decision; drives the C4 teacher gate.

    Separate from H1 rating: ``accepted`` approves the C4 pack (unblocking H2),
    ``rejected`` rejects it; the structured record is descriptive evidence.
    """
    service = C4GovernanceApplicationService()
    try:
        await service.record_c4_governance_decision(
            db=db,
            experiment_id=experiment_id,
            teacher_decision=payload.teacher_decision,
            issue_category=payload.issue_category,
            teacher_comment=payload.teacher_comment,
            regeneration_count=payload.regeneration_count,
            changed=payload.changed,
            review_time_seconds=payload.review_time_seconds,
            decided_by=actor.email or actor.auth_id,
        )
        return await service.c4_governance_summary(db=db, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.get("/{experiment_id}/c4-governance/summary", response_model=C4GovernanceSummary)
async def get_c4_governance_summary(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> C4GovernanceSummary:
    """Descriptive C4 governance aggregations (approval / regeneration / issues)."""
    service = C4GovernanceApplicationService()
    try:
        return await service.c4_governance_summary(db=db, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.get("/research-defaults")
async def get_research_defaults() -> JsonObject:
    """The configured default lesson context for the synthetic harness (a 3rd-term subtopic).

    Declared before ``/{experiment_id}`` so the literal path is matched first.
    """
    defaults = CONFIG.research_defaults
    return {
        "grade": defaults.grade,
        "subject": defaults.subject,
        "term": defaults.term,
        "subtopic": defaults.subtopic,
    }


@router.get("/{experiment_id}/story", response_model=ExperimentStoryResponse)
async def get_experiment_story(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExperimentStoryResponse:
    """The experiment's pipeline as an ordered, log-traceable story (per-step trace)."""
    service = ExperimentApplicationService()
    try:
        story = await ExperimentStoryApplicationService(service.repository).build_experiment_story(
            db=db, experiment_id=experiment_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return ExperimentStoryResponse.model_validate(story)


@router.get("/{experiment_id}", response_model=ExperimentDetailResponse)
async def get_experiment(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExperimentDetailResponse:
    service = ExperimentApplicationService()
    try:
        experiment = await service.get_experiment(db=db, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    executions = [
        await ExecutionApplicationService(
            service.repository, service.learner_state_service
        ).sync_execution_progress(db=db, execution=execution)
        for execution in await service.repository.list_executions_for_experiment(db, experiment.id)
    ]
    execution_payloads = []
    for execution in executions:
        condition_runs = await service.repository.list_condition_runs(db, execution.id)
        focal_cases = await service.repository.list_focal_cases(db, execution.id)
        packets = await service.repository.list_packets(db, execution.id)
        execution_payloads.append(
            _execution_response(
                experiment.experiment_id,
                execution,
                condition_runs=condition_runs,
                focal_cases=focal_cases,
                packets=packets,
            )
        )
    latest_summary = None
    if executions:
        latest_summary = await ResultsSummaryApplicationService(
            service.repository
        ).build_results_summary(
            db=db,
            execution_id=executions[0].execution_id,
        )
    experiment_response, selected_focal_learners = await _experiment_response(
        service,
        db,
        experiment,
    )
    modes = await service.repository.evaluation_modes_for_experiments(db, [experiment.id])
    experiment_response.evaluation_mode = modes.get(experiment.id)
    if experiment_response.lesson_period_id is not None:
        parent = await service.repository.get_investigation_for_lesson_period(
            db,
            lesson_period_id=experiment_response.lesson_period_id,
            teacher_workspace_id=experiment_response.teacher_workspace_id,
        )
        if parent is not None:
            experiment_response.investigation_id = parent.investigation_id
            experiment_response.investigation_code = parent.investigation_code
    focal_learner_candidates = [
        _focal_candidate_response(candidate)
        for candidate in await ExperimentContextApplicationService(
            service.repository
        ).list_focal_learner_candidates(
            db=db,
            experiment=experiment,
        )
    ]
    return ExperimentDetailResponse(
        experiment=experiment_response,
        executions=execution_payloads,
        focal_learner_candidates=focal_learner_candidates,
        selected_focal_learners=selected_focal_learners,
        latest_summary=latest_summary,
    )


@router.post("/{experiment_id}/executions", response_model=ExperimentExecutionResponse)
async def create_experiment_execution(
    experiment_id: str,
    payload: ExperimentExecutionCreateRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> ExperimentExecutionResponse:
    service = ExperimentApplicationService()
    try:
        experiment = await service.get_experiment(db=db, experiment_id=experiment_id)
        execution = await ExecutionApplicationService(
            service.repository, service.learner_state_service
        ).start_execution(
            db=db,
            experiment_id=experiment_id,
            hypothesis=payload.hypothesis,
            runtime_snapshot=payload.runtime_snapshot,
            focal_case_count=payload.focal_case_count,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    condition_runs = await service.repository.list_condition_runs(db, execution.id)
    focal_cases = await service.repository.list_focal_cases(db, execution.id)
    packets = await service.repository.list_packets(db, execution.id)
    return _execution_response(
        experiment.experiment_id,
        execution,
        condition_runs=condition_runs,
        focal_cases=focal_cases,
        packets=packets,
    )


@router.post("/{experiment_id}/synthetic-students")
async def trigger_synthetic_students(
    experiment_id: str,
    n: int = Query(default=6, ge=1, le=30),
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> JsonObject:
    """Queue N synthetic LLM students to answer this lesson's diagnostic (seeds H2)."""
    service = ExperimentApplicationService()
    try:
        experiment = await service.get_experiment(db=db, experiment_id=experiment_id)
        context = await ExperimentContextApplicationService(
            service.repository
        ).get_experiment_context(db=db, experiment=experiment)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    if not context.base_pack_approved:
        raise HTTPException(
            status_code=409,
            detail="Approve the class-level base pack before running synthetic students.",
        )
    tcs = context.workspace.term_class_subject
    class_id = str(tcs.class_id) if tcs is not None and tcs.class_id is not None else None

    from app.domains.assessments.tasks import synthetic_students

    synthetic_students.delay(experiment.plan_version_id, n, class_id, experiment_id)
    return {"status": "queued", "plan_version_id": experiment.plan_version_id, "n": n}


@router.post("/{experiment_id}/synthetic-rate")
async def trigger_synthetic_rate(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> JsonObject:
    """Queue synthetic expert-teacher raters to score every packet of this experiment."""
    service = ExperimentApplicationService()
    try:
        await service.get_experiment(db=db, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    from app.domains.evaluation.tasks import synthetic_rate

    synthetic_rate.delay(experiment_id)
    return {"status": "queued"}


@router.post("/{experiment_id}/synthetic-teacher")
async def trigger_synthetic_teacher(
    experiment_id: str,
    max_rounds: int = Query(default=2, ge=0, le=5),
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> JsonObject:
    """Queue the synthetic teacher to review/approve every pending pack of this experiment."""
    service = ExperimentApplicationService()
    try:
        await service.get_experiment(db=db, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    from app.domains.evaluation.tasks import synthetic_teacher

    synthetic_teacher.delay(experiment_id, max_rounds)
    return {"status": "queued"}


@router.post("/{experiment_id}/synthetic-loop")
async def trigger_synthetic_loop(
    experiment_id: str,
    max_rounds: int = Query(default=2, ge=0, le=5),
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> JsonObject:
    """Queue the full synthetic evaluation loop: teacher-review -> export packets -> rate."""
    service = ExperimentApplicationService()
    try:
        await service.get_experiment(db=db, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    from app.domains.evaluation.tasks import synthetic_loop

    synthetic_loop.delay(experiment_id, max_rounds)
    return {"status": "queued"}


@router.websocket("/{experiment_id}/synthetic/ws")
async def synthetic_progress_ws(websocket: WebSocket, experiment_id: str) -> None:
    """Live progress stream for an experiment's synthetic test flows (students + ratings)."""
    await websocket.accept()
    channel = synthetic_channel(experiment_id)
    client = get_async_redis_client()
    pubsub = client.pubsub()
    await pubsub.subscribe(channel)
    try:
        async for message in pubsub.listen():
            if message.get("type") == "message":
                await websocket.send_text(message.get("data"))
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe(channel)
        await pubsub.close()
        await client.close()


@router.post("/workspaces/{workspace_id}/generate-plans")
async def generate_term_plans(
    workspace_id: uuid.UUID,
    approve: bool = Query(default=True),
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> JsonObject:
    """Research testing: generate (and by default approve) a lesson plan for every lesson
    in the workspace that has no approved plan yet — to seed a whole term's corpus.
    """
    from app.domains.experiments.tasks import generate_term_plans as task

    task.delay(str(workspace_id), approve)
    return {"status": "queued", "workspace_id": str(workspace_id), "approve": approve}


@router.websocket("/workspaces/{workspace_id}/plans/ws")
async def term_plans_progress_ws(websocket: WebSocket, workspace_id: str) -> None:
    """Live progress stream for a term's batch lesson-plan generation."""
    await websocket.accept()
    channel = corpus_channel(workspace_id)
    client = get_async_redis_client()
    pubsub = client.pubsub()
    await pubsub.subscribe(channel)
    try:
        async for message in pubsub.listen():
            if message.get("type") == "message":
                await websocket.send_text(message.get("data"))
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe(channel)
        await pubsub.close()
        await client.close()


@router.get("/executions/{execution_id}", response_model=ExperimentExecutionResponse)
async def get_execution(
    execution_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExperimentExecutionResponse:
    service = ExperimentApplicationService()
    execution_service = ExecutionApplicationService(
        service.repository, service.learner_state_service
    )
    try:
        execution = await execution_service.get_execution(db=db, execution_id=execution_id)
        execution = await execution_service.sync_execution_progress(db=db, execution=execution)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    experiment = await service.repository.get_experiment_by_db_id(db, execution.experiment_db_id)
    if experiment is None:
        raise HTTPException(status_code=404, detail="experiment_not_found")
    condition_runs = await service.repository.list_condition_runs(db, execution.id)
    focal_cases = await service.repository.list_focal_cases(db, execution.id)
    packets = await service.repository.list_packets(db, execution.id)
    return _execution_response(
        experiment.experiment_id,
        execution,
        condition_runs=condition_runs,
        focal_cases=focal_cases,
        packets=packets,
    )


@router.post(
    "/executions/{execution_id}/packets/export",
    response_model=EvaluationPacketExportResponse,
)
async def export_execution_packets(
    execution_id: str,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> EvaluationPacketExportResponse:
    service = ExperimentApplicationService()
    execution_service = ExecutionApplicationService(
        service.repository, service.learner_state_service
    )
    try:
        execution = await execution_service.get_execution(db=db, execution_id=execution_id)
        execution = await execution_service.sync_execution_progress(db=db, execution=execution)
        packets = await PacketExportApplicationService(service.repository).export_packets(
            db=db, execution_id=execution_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return EvaluationPacketExportResponse(
        execution_id=execution.execution_id,
        hypothesis=Hypothesis(execution.hypothesis),
        packet_count=len(packets),
        packets=[
            EvaluationPacketResponse(
                evaluation_packet_id=packet.evaluation_packet_id,
                packet_code=packet.packet_code,
                hypothesis=Hypothesis(packet.hypothesis),
                status=PacketStatus(packet.status),
                primary_condition_run_id=packet.primary_condition_run_id,
                experiment_focal_case_id=packet.experiment_focal_case_id,
                export_refs=packet.export_refs_json,
                condition_run_ids=list(packet.condition_run_ids_json),
            )
            for packet in packets
        ],
    )
