from __future__ import annotations

import uuid
from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.assessments.classwork_schemas import (
    ClassworkCoverageResponse,
    ManualClassworkCreateRequest,
)
from app.domains.experiments.api.deps import experiment_repository
from app.domains.experiments.api.progress_stream import stream_channel_to_websocket
from app.domains.experiments.api.schemas import (
    EvaluationPacketExportResponse,
    ExperimentApprovedVersionResponse,
    ExperimentCreateRequest,
    ExperimentDetailResponse,
    ExperimentEndRequest,
    ExperimentExecutionCreateRequest,
    ExperimentExecutionResponse,
    ExperimentFocalLearnerSelectionResponse,
    ExperimentFocalLearnerUpdateRequest,
    ExperimentLessonOptionResponse,
    ExperimentManualPlanRequest,
    ExperimentPlanFreezeRequest,
    ExperimentResponse,
    ExperimentSandboxRequest,
    ExperimentStoryResponse,
    ExperimentWorkspaceOptionResponse,
)
from app.domains.experiments.api.workflow_schemas import WorkflowSnapshotResponse
from app.domains.experiments.application.authorization import ExperimentAuthorization
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_launch import retry_condition, start_execution
from app.domains.experiments.application.experiment_story_service import (
    ExperimentStoryApplicationService,
)
from app.domains.experiments.application.experiment_views import (
    ExperimentViewBuilder,
    render_evaluation_packet_response,
)
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.application.lookups import execution_or_error
from app.domains.experiments.application.packet_export_service import (
    PacketExportApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.application.service import ExperimentApplicationService
from app.domains.experiments.application.synthetic_progress import synthetic_channel
from app.domains.experiments.application.workflow_service import (
    WorkflowApplicationService,
)
from app.domains.experiments.domain.types import Hypothesis
from app.infra.celery_dispatch import enqueue_task
from app.shared.auth import (
    ROLE_ADMIN,
    Actor,
    get_actor,
)
from app.shared.authz import requires
from app.shared.json_types import JsonObject

router = APIRouter(prefix="/experiments", tags=["experiments"])


def _raise_http_error(error: ExperimentApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


# ===== Workspace + lesson catalogue =====


@router.get("/workspaces", response_model=list[ExperimentWorkspaceOptionResponse])
async def list_experiment_workspaces(
    school_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="workspace:*", act="read")),
) -> list[ExperimentWorkspaceOptionResponse]:
    """List teacher workspaces eligible for experiment use.

    Researcher (and other wildcard roles) see every workspace; a teacher sees
    only the workspaces they teach. The teacher filter is server-set from the
    actor — callers can't widen it by guessing UUIDs.
    """
    teacher_id_filter = None if actor.is_research_manager else actor.teacher_id
    return await ExperimentViewBuilder(repository).list_workspace_options(
        school_id=school_id, teacher_id=teacher_id_filter
    )


@router.get(
    "/workspaces/{workspace_id}/lessons",
    response_model=list[ExperimentLessonOptionResponse],
)
async def list_workspace_lessons(
    workspace_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="workspace:*", act="read")),
) -> list[ExperimentLessonOptionResponse]:
    """List runnable lessons for a workspace + their under-research flag."""
    try:
        return await ExperimentViewBuilder(repository).list_workspace_lesson_options(
            workspace_id=workspace_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.get(
    "/workspaces/{workspace_id}/lessons/{lesson_period_id}/approved-versions",
    response_model=list[ExperimentApprovedVersionResponse],
)
async def list_workspace_lesson_versions(
    workspace_id: uuid.UUID,
    lesson_period_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="workspace:*", act="read")),
) -> list[ExperimentApprovedVersionResponse]:
    """List approved plan versions for a specific workspace + lesson pair."""
    try:
        return await ExperimentViewBuilder(repository).list_workspace_lesson_approved_versions(
            workspace_id=workspace_id, lesson_period_id=lesson_period_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)


# ===== Experiment CRUD =====


@router.post("", response_model=ExperimentResponse)
async def create_experiment(
    payload: ExperimentCreateRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="create")),
) -> ExperimentResponse:
    """Create an experiment for one (workspace, lesson) inside a study.

    Researcher-only: this stands up the experiment container under its parent study.
    Multiple experiments per lesson are allowed. The assigned teacher authors +
    freezes its own plan afterwards (see the plan routes below).
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.create_experiment(
            db=db,
            investigation_id=payload.investigation_id,
            teacher_workspace_id=payload.teacher_workspace_id,
            lesson_period_id=payload.lesson_period_id,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


@router.post("/{experiment_id}/plan", response_model=ExperimentResponse)
async def author_experiment_plan(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="author_plan")),
) -> ExperimentResponse:
    """Author the experiment's OWN plan — the assigned teacher's action.

    Mints a fresh plan on the experiment's lesson (separate from production), gated
    to a teacher who teaches the class (a research-manager bypasses).
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.author_experiment_plan(
            db=db, experiment_id=experiment_id, actor=actor
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


@router.post("/{experiment_id}/plan/manual", response_model=ExperimentResponse)
async def author_experiment_plan_manual(
    experiment_id: str,
    payload: ExperimentManualPlanRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="author_plan")),
) -> ExperimentResponse:
    """Author the experiment's plan from hand-entered content (FD-01).

    The manual counterpart of ``POST /{experiment_id}/plan``: instead of LLM
    drafting, the teacher/researcher supplies the plan content. Gated to a teacher
    who teaches the class (a research-manager bypasses); 422 on a validation gap.
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.author_experiment_plan_manual(
            db=db,
            experiment_id=experiment_id,
            actor=actor,
            session_plan_content=payload.session_plan,
            original_document_attachment_id=payload.original_document_attachment_id,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


@router.post("/{experiment_id}/plan/freeze", response_model=ExperimentResponse)
async def freeze_experiment_plan(
    experiment_id: str,
    payload: ExperimentPlanFreezeRequest | None = None,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="freeze_plan")),
) -> ExperimentResponse:
    """Freeze the experiment's plan — the teacher's approval, which triggers C0–C3.

    Same gate + ownership as the production lesson-plan approval. An optional
    ``accepted_version_id`` re-binds the experiment to a revised head version
    (from the feedback loop) before approving, so revisions aren't lost.
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.freeze_experiment_plan(
            db=db,
            experiment_id=experiment_id,
            actor=actor,
            accepted_version_id=payload.accepted_version_id if payload else None,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


@router.post("/{experiment_id}/review-note", response_model=ExperimentResponse)
async def create_experiment_review_note(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="pack:*", act="create")),
) -> ExperimentResponse:
    """Teacher action: generate the class review note for an accepted lesson.

    Kicks off the background build (the research conditions + the class review
    note the teacher reviews). Gated to the owning teacher (a research-manager
    bypasses). Idempotent — re-clicking is rejected by the execution guard.
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.create_review_note(
            db=db, experiment_id=experiment_id, actor=actor
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


@router.post("/{experiment_id}/classwork/manual", response_model=ClassworkCoverageResponse)
async def author_experiment_classwork_manual(
    experiment_id: str,
    payload: ManualClassworkCreateRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="author_plan")),
) -> ClassworkCoverageResponse:
    """Enter the experiment lesson's real classwork by hand (FD-02).

    The classwork counterpart of ``POST /{experiment_id}/plan/manual``. Gated to a
    teacher who teaches the class (a research-manager bypasses); returns the
    items-per-objective coverage report so the UI flags objectives with no items.
    """
    service = ExperimentApplicationService(repository)
    try:
        return await service.author_experiment_classwork_manual(
            db=db, experiment_id=experiment_id, actor=actor, items=payload.items
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)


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
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="author_plan")),
) -> list[ExperimentResponse]:
    """List experiments matching the filters + optional free-text query.

    Researcher (wildcard) sees all and may pass any teacher_id / workspace_id
    filter. A teacher's view is scope-locked: ``teacher_id`` is forced to the
    actor's user id regardless of what the caller passes, so Teacher Jane can
    never see Teacher Bob's experiments via a forged query string.

    Guard is ``lesson_plan:* / author_plan`` (teacher + researcher) rather than
    ``experiment:* / read`` so the teacher can reach their own plan queue
    without reopening the broader experiment-read surface that was removed when
    researcher-only routes were split out.
    """
    workspace_filter = teacher_workspace_id or workspace_id
    # Researcher and admin both see the whole list — researcher because they
    # own the study; admin because their cross-reference filters (e.g.
    # "students in experiment X" on the user-management page) need it.
    # Teachers stay scope-locked to their own teacher_id (defence in depth).
    if actor.is_research_manager or actor.role == ROLE_ADMIN:
        effective_teacher_id = uuid.UUID(teacher_id) if teacher_id else None
    else:
        effective_teacher_id = actor.teacher_id
    filters = ExperimentListFilters(
        school_id=uuid.UUID(school_id) if school_id else None,
        teacher_id=effective_teacher_id,
        workspace_id=uuid.UUID(workspace_filter) if workspace_filter else None,
        plan_version_id=plan_version_id,
        experiment_code=experiment_code,
        hypothesis=hypothesis,
        status=status,
        query=query,
        limit=limit,
    )
    return await ExperimentViewBuilder(repository).list_experiment_views(filters=filters)


@router.put(
    "/{experiment_id}/focal-learners",
    response_model=ExperimentFocalLearnerSelectionResponse,
)
async def update_focal_learners(
    experiment_id: str,
    payload: ExperimentFocalLearnerUpdateRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="update_focal_learners")),
) -> ExperimentFocalLearnerSelectionResponse:
    """Update the teacher's H2 focal-learner selection (validated against class roster)."""
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.update_focal_learners(
            db=db,
            experiment_id=experiment_id,
            learner_ids=payload.learner_ids,
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    _response, selected_focal_learners = await ExperimentViewBuilder(
        service.repository
    ).build_experiment_view(experiment=experiment)
    return ExperimentFocalLearnerSelectionResponse(
        experiment_id=experiment.experiment_id,
        learner_ids=list(experiment.focal_learner_ids or []),
        candidates=selected_focal_learners,
    )


@router.post("/{experiment_id}/end", response_model=ExperimentResponse)
async def end_experiment(
    experiment_id: str,
    payload: ExperimentEndRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="end")),
) -> ExperimentResponse:
    """End a study (research-manager action) so it stops accepting new executions."""
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.end_experiment(
            db=db, experiment_id=experiment_id, ended_by=payload.ended_by
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


@router.post("/{experiment_id}/sandbox", response_model=ExperimentResponse)
async def set_experiment_sandbox(
    experiment_id: str,
    payload: ExperimentSandboxRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="set_sandbox")),
) -> ExperimentResponse:
    """Mark/unmark an experiment as a throwaway sandbox (never counts as real)."""
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.set_sandbox(
            db=db, experiment_id=experiment_id, is_sandbox=payload.is_sandbox
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
        experiment=experiment
    )
    return response


# C4 governance is the classroom teacher's base-pack review + approval (the
# study-pack revision loop + the pack-approve action). It is NOT a separate
# decision form recorded here — that surface was retired. base_pack_approved
# is the C4-ready signal; C4GovernanceApplicationService still owns the
# C3->C4 base-pack gate used by execution + the experiment views.


# ===== Research defaults + story =====


@router.get("/research-defaults")
async def get_research_defaults() -> JsonObject:
    """Return the configured default lesson context for the synthetic harness (a 3rd-term subtopic).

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
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> ExperimentStoryResponse:
    """Render the experiment's pipeline as an ordered, log-traceable story (per-step trace)."""
    service = ExperimentApplicationService(repository)
    try:
        await ExperimentAuthorization(service.repository).load_and_authorize_experiment(
            db=db, actor=actor, experiment_id=experiment_id
        )
        story = await ExperimentStoryApplicationService(repository).build_experiment_story(
            db=db, experiment_id=experiment_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return ExperimentStoryResponse.model_validate(story)


# ===== Detail + executions =====


@router.get("/{experiment_id}", response_model=ExperimentDetailResponse)
async def get_experiment(
    experiment_id: str,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> ExperimentDetailResponse:
    """Return the full experiment detail view (header + executions + focal candidates + summary).

    Researcher surface: the teacher role holds no ``experiment:*`` verb, so
    teachers are denied role-wide here (their flows ride ``workspace:*`` /
    ``pack:*``); ``load_and_authorize_experiment`` adds row-level isolation
    for roles that do pass the gate.
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await ExperimentAuthorization(
            service.repository
        ).load_and_authorize_experiment(db=db, actor=actor, experiment_id=experiment_id)
        return await ExperimentViewBuilder(repository).build_experiment_detail_view(
            experiment=experiment
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.get("/{experiment_id}/summary", response_model=ExperimentResponse)
async def get_experiment_summary(
    experiment_id: str,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="lesson_plan:*", act="author_plan")),
) -> ExperimentResponse:
    """Return just the experiment header — the teacher's lesson-prep view.

    The teacher-accessible counterpart to ``get_experiment``: same per-id
    row-level isolation (``load_and_authorize_experiment``), but guarded by
    ``lesson_plan:* / author_plan`` (teacher + researcher) instead of
    ``experiment:* / read``, and returning ONLY the ``ExperimentResponse``
    header — no executions / focal candidates / result summary, which are the
    researcher surfaces the ``experiment:*`` gate protects. Drives the teacher's
    experiment-plan / lesson-prep page, which reads header fields only. The gate
    mirrors ``list_experiments`` so the teacher can reach a single experiment in
    their own plan queue without reopening the broader experiment-read surface.
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await ExperimentAuthorization(
            service.repository
        ).load_and_authorize_experiment(db=db, actor=actor, experiment_id=experiment_id)
        response, _selected = await ExperimentViewBuilder(repository).build_experiment_view(
            experiment=experiment
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return response


@router.get("/{experiment_id}/workflow", response_model=WorkflowSnapshotResponse)
async def get_experiment_workflow(
    experiment_id: str,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> WorkflowSnapshotResponse:
    """Return the 7-phase / 18-row workflow snapshot for the Overview.

    This is the CQRS read-model port — the frontend previously derived these
    rows client-side from the detail + statistics payloads. The same
    derivation now lives in ``workflow_service.build_snapshot`` so any other
    consumer (CLI, automation, thesis appendix export) sees the same shape.
    """
    service = WorkflowApplicationService(repository)
    try:
        return await service.compute(db=db, actor=actor, experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.post("/{experiment_id}/executions", response_model=ExperimentExecutionResponse)
async def create_experiment_execution(
    experiment_id: str,
    payload: ExperimentExecutionCreateRequest,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="execution:*", act="create")),
) -> ExperimentExecutionResponse:
    """Start a new execution for an experiment + return the resolved execution DTO."""
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.get_experiment(experiment_id=experiment_id)
        execution = await start_execution(
            service.repository,
            db,
            experiment_id=experiment_id,
            hypothesis=payload.hypothesis,
            runtime_snapshot=payload.runtime_snapshot,
        )
        return await ExperimentViewBuilder(
            service.repository, service.learner_state_service
        ).build_execution_view_for(experiment_id=experiment.experiment_id, execution=execution)
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.post(
    "/{experiment_id}/conditions/{condition_code}/retry",
    response_model=ExperimentExecutionResponse,
)
async def retry_experiment_condition(
    experiment_id: str,
    condition_code: str,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="execution:*", act="retry")),
) -> ExperimentExecutionResponse:
    """Retry one FAILED H1 condition (research-admin only).

    Regenerates just that pack; the succeeded (frozen) conditions are untouched.
    """
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.get_experiment(experiment_id=experiment_id)
        execution = await retry_condition(
            service.repository,
            db,
            experiment_id=experiment_id,
            condition_code=condition_code,
        )
        return await ExperimentViewBuilder(
            service.repository, service.learner_state_service
        ).build_execution_view_for(experiment_id=experiment.experiment_id, execution=execution)
    except ExperimentApplicationError as error:
        _raise_http_error(error)


# ===== Synthetic-test triggers (research-manager only) =====


@router.post("/{experiment_id}/synthetic-students")
async def trigger_synthetic_students(
    experiment_id: str,
    n: int = Query(default=6, ge=1, le=30),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="synthetic:*", act="trigger")),
) -> JsonObject:
    """Queue N synthetic LLM students to answer this lesson's diagnostic (seeds H2)."""
    service = ExperimentApplicationService(repository)
    try:
        experiment = await service.get_experiment(experiment_id=experiment_id)
        plan_version_id, class_id = await ExperimentViewBuilder(
            service.repository
        ).resolve_synthetic_students_context(experiment=experiment)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    enqueue_task(
        "assessments.synthetic_students", args=[plan_version_id, n, class_id, experiment_id]
    )
    return {"status": "queued", "plan_version_id": plan_version_id, "n": n}


@router.post("/{experiment_id}/synthetic-rate")
async def trigger_synthetic_rate(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="synthetic:*", act="trigger")),
) -> JsonObject:
    """Queue synthetic expert-teacher raters to score every packet of this experiment."""
    service = ExperimentApplicationService(repository)
    try:
        await service.get_experiment(experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    enqueue_task("evaluation.synthetic_rate", args=[experiment_id])
    return {"status": "queued"}


@router.post("/{experiment_id}/synthetic-teacher")
async def trigger_synthetic_teacher(
    experiment_id: str,
    max_rounds: int = Query(default=2, ge=0, le=5),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="synthetic:*", act="trigger")),
) -> JsonObject:
    """Queue the synthetic teacher to review/approve every pending pack of this experiment."""
    service = ExperimentApplicationService(repository)
    try:
        await service.get_experiment(experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    enqueue_task("evaluation.synthetic_teacher", args=[experiment_id, max_rounds])
    return {"status": "queued"}


@router.post("/{experiment_id}/synthetic-loop")
async def trigger_synthetic_loop(
    experiment_id: str,
    max_rounds: int = Query(default=2, ge=0, le=5),
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="synthetic:*", act="trigger")),
) -> JsonObject:
    """Queue the full synthetic evaluation loop: teacher-review -> export packets -> rate."""
    service = ExperimentApplicationService(repository)
    try:
        await service.get_experiment(experiment_id=experiment_id)
    except ExperimentApplicationError as error:
        _raise_http_error(error)

    enqueue_task("evaluation.synthetic_loop", args=[experiment_id, max_rounds])
    return {"status": "queued"}


# ===== WebSocket streams =====


@router.websocket("/{experiment_id}/synthetic/ws")
async def synthetic_progress_ws(websocket: WebSocket, experiment_id: str) -> None:
    """Live progress stream for an experiment's synthetic test flows (students + ratings)."""
    await stream_channel_to_websocket(websocket, synthetic_channel(experiment_id))


# ===== Execution detail + packet export =====


@router.get("/executions/{execution_id}", response_model=ExperimentExecutionResponse)
async def get_execution(
    execution_id: str,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> ExperimentExecutionResponse:
    """Return the detail DTO for one execution (runs + focal cases + packets)."""
    try:
        return await ExperimentViewBuilder(repository).build_execution_detail_view(
            execution_id=execution_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.post(
    "/executions/{execution_id}/packets/export",
    response_model=EvaluationPacketExportResponse,
)
async def export_execution_packets(
    execution_id: str,
    db: AsyncSession = Depends(get_db),
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    _actor: Actor = Depends(requires(obj="execution:*", act="export")),
) -> EvaluationPacketExportResponse:
    """Build (or re-use) the rater packets for one execution."""
    service = ExperimentApplicationService(repository)
    try:
        execution = await execution_or_error(service.repository, execution_id)
        packets = await PacketExportApplicationService(repository).export_packets(
            db=db, execution_id=execution_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return EvaluationPacketExportResponse(
        execution_id=execution.execution_id,
        hypothesis=Hypothesis(execution.hypothesis),
        packet_count=len(packets),
        packets=[render_evaluation_packet_response(packet) for packet in packets],
    )
