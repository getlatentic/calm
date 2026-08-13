from __future__ import annotations

from typing import TYPE_CHECKING, NoReturn

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    # ORM model used only in a type annotation on a private DTO mapper —
    # ``api ↛ models`` runtime rule kept clean by hoisting under TYPE_CHECKING.
    from app.domains.evaluation.application.rater_assignment_service import (
        AssignedRater,
    )
    from app.domains.evaluation.infrastructure.models import RaterAssignment

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.evaluation.api.deps import (
    audit_service,
    blinding_key_service,
    evaluation_service,
    export_service,
    rater_assignment_service,
    rating_import_service,
    statistics_service,
)
from app.domains.evaluation.api.schemas import (
    AssignedRaterResponse,
    AuditAssignmentSlotResponse,
    BlindingKeyRowResponse,
    EvaluationMetaResponse,
    EvaluationPacketQueueItemResponse,
    EvaluationRaterResponse,
    EvaluationRaterSessionRequest,
    EvaluationRatingResponse,
    ExperimentAssignmentsResponse,
    H1AssignmentSlotResponse,
    H1PacketDetailResponse,
    H1PacketRatingSaveRequest,
    H2AssignmentSlotResponse,
    H2PacketDetailResponse,
    H2PacketRatingSaveRequest,
    MyQueueLineResponse,
    MyQueueResponse,
    RaterAssignmentAuditRequest,
    RaterAssignmentBundleRequest,
    RaterAssignmentBundleResponse,
    RaterAssignmentH1Request,
    RaterAssignmentH2Request,
    RaterAssignmentResponse,
    RatingImportRequest,
    SourceAuditBuildResponse,
    SourceAuditItemDetailResponse,
    SourceAuditQueueItemResponse,
    SourceAuditRatingResponse,
    SourceAuditRatingSaveRequest,
)
from app.domains.evaluation.application.audit_service import AuditApplicationService
from app.domains.evaluation.application.blinding_key_service import BlindingKeyService
from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.export_schemas import ExperimentDataset
from app.domains.evaluation.application.export_service import ExportApplicationService
from app.domains.evaluation.application.rater_assignment_service import (
    RaterAssignmentService,
)
from app.domains.evaluation.application.rating_import_service import (
    OfflineRatingRow,
    RatingImportApplicationService,
)
from app.domains.evaluation.application.result_schemas import (
    ExperimentRatingsSummary,
    ExperimentStatistics,
    InvestigationResultsRollup,
    RatingImportResult,
)
from app.domains.evaluation.application.service import EvaluationApplicationService
from app.domains.evaluation.application.statistics_service import (
    StatisticsApplicationService,
)
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.experiment_enums import Hypothesis
from app.shared.json_types import JsonObject

router = APIRouter(prefix="/evaluation", tags=["evaluation"])


def _raise_http_error(error: EvaluationApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


@router.get("/meta", response_model=EvaluationMetaResponse)
async def get_evaluation_meta() -> EvaluationMetaResponse:
    """Public study identity for the rater workspace header (mirrors the print packs)."""
    return EvaluationMetaResponse(
        institution_name=CONFIG.institution_name,
        study_title=CONFIG.study_title,
        textbook_name=CONFIG.textbook_name,
    )


@router.post("/raters/session", response_model=EvaluationRaterResponse)
async def create_rater_session(
    payload: EvaluationRaterSessionRequest,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rater_session:*", act="create")),
) -> EvaluationRaterResponse:
    # Self-identification: a rater binds to their own ``EvaluationRater`` profile.
    # Gated on its OWN ``rater_session:*`` verb (NOT the broad ``auth/user:*,
    # create`` that also guards user / school / learner onboarding) so a rater
    # cannot reach those admin endpoints. Raters, admins, and researchers hold it.
    try:
        rater = await service.identify_rater(db=db, display_name=payload.display_name)
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return EvaluationRaterResponse(
        rater_id=rater.rater_id,
        display_name=rater.display_name,
        created_at=rater.created_at,
        updated_at=rater.updated_at,
    )


@router.get("/raters", response_model=list[EvaluationRaterResponse])
async def list_raters(
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    _actor: Actor = Depends(requires(obj="assignment:*", act="read")),
) -> list[EvaluationRaterResponse]:
    """Every rater profile — drives the admin "Assign raters" picker.

    Gated on ``assignment:*, read`` (which a rater also holds for their own
    queue). The data set is small, so we don't paginate; the picker filters
    client-side. A rater hitting this learns its peers' display names, which
    is intentionally public within the study.
    """
    raters = await service.list_raters(db=db)
    return [
        EvaluationRaterResponse(
            rater_id=rater.rater_id,
            display_name=rater.display_name,
            created_at=rater.created_at,
            updated_at=rater.updated_at,
        )
        for rater in raters
    ]


@router.get("/h1/packets", response_model=list[EvaluationPacketQueueItemResponse])
async def list_h1_packets(
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> list[EvaluationPacketQueueItemResponse]:
    try:
        payload = await service.list_packet_queue(
            db=db,
            hypothesis=Hypothesis.H1,
            rater_id=rater_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return [EvaluationPacketQueueItemResponse.model_validate(item) for item in payload]


@router.get("/h2/packets", response_model=list[EvaluationPacketQueueItemResponse])
async def list_h2_packets(
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> list[EvaluationPacketQueueItemResponse]:
    try:
        payload = await service.list_packet_queue(
            db=db,
            hypothesis=Hypothesis.H2,
            rater_id=rater_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return [EvaluationPacketQueueItemResponse.model_validate(item) for item in payload]


@router.get("/h1/packets/{evaluation_packet_id}", response_model=H1PacketDetailResponse)
async def get_h1_packet(
    evaluation_packet_id: str,
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> H1PacketDetailResponse:
    try:
        payload = await service.get_packet_detail(
            db=db,
            hypothesis=Hypothesis.H1,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return H1PacketDetailResponse.model_validate(payload)


@router.get("/h1/packets/{evaluation_packet_id}/worksheet.pdf")
async def download_h1_packet_worksheet(
    evaluation_packet_id: str,
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> Response:
    try:
        pdf_bytes, filename = await service.export_h1_packet_worksheet(
            db=db,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/h2/packets/{evaluation_packet_id}", response_model=H2PacketDetailResponse)
async def get_h2_packet(
    evaluation_packet_id: str,
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> H2PacketDetailResponse:
    try:
        payload = await service.get_packet_detail(
            db=db,
            hypothesis=Hypothesis.H2,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return H2PacketDetailResponse.model_validate(payload)


@router.get("/h2/packets/{evaluation_packet_id}/worksheet.pdf")
async def download_h2_packet_worksheet(
    evaluation_packet_id: str,
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> Response:
    try:
        pdf_bytes, filename = await service.export_h2_packet_worksheet(
            db=db,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.put(
    "/h1/packets/{evaluation_packet_id}/ratings",
    response_model=EvaluationRatingResponse,
)
async def save_h1_rating(
    evaluation_packet_id: str,
    payload: H1PacketRatingSaveRequest,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    actor: Actor = Depends(requires(obj="rating:*", act="create")),
) -> EvaluationRatingResponse:
    """Submit / revise an H1 rating.

    Rater identity is derived from the actor — callers can no longer claim to
    be a different rater via the URL.
    """
    try:
        rater = await service.runtime.rater_for_actor_or_error(db=db, actor=actor)
        saved = await service.save_h1_rating(
            db=db,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater.rater_id,
            payload=payload,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return EvaluationRatingResponse.model_validate(saved)


@router.put(
    "/h2/packets/{evaluation_packet_id}/ratings",
    response_model=EvaluationRatingResponse,
)
async def save_h2_rating(
    evaluation_packet_id: str,
    payload: H2PacketRatingSaveRequest,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    actor: Actor = Depends(requires(obj="rating:*", act="create")),
) -> EvaluationRatingResponse:
    """Submit / revise an H2 rating. Rater identity is derived from the actor."""
    try:
        rater = await service.runtime.rater_for_actor_or_error(db=db, actor=actor)
        saved = await service.save_h2_rating(
            db=db,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater.rater_id,
            payload=payload,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return EvaluationRatingResponse.model_validate(saved)


@router.get("/summary")
async def evaluation_summary(
    artefact_id: str | None = None,
    db: AsyncSession = Depends(get_db),
    service: EvaluationApplicationService = Depends(evaluation_service),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> JsonObject:
    return await service.summary(db=db, artefact_id=artefact_id)


@router.get("/experiments/{experiment_id}/ratings", response_model=ExperimentRatingsSummary)
async def experiment_ratings_summary(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: StatisticsApplicationService = Depends(statistics_service),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> ExperimentRatingsSummary:
    """Rater-rating progress for a study (research results dashboard)."""
    try:
        return await service.experiment_ratings_summary(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.get("/experiments/{experiment_id}/statistics", response_model=ExperimentStatistics)
async def experiment_statistics(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: StatisticsApplicationService = Depends(statistics_service),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> ExperimentStatistics:
    """H1/H2 hypothesis tests + inter-rater reliability for the results dashboard."""
    try:
        return await service.experiment_statistics(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.get(
    "/investigations/{investigation_id}/results",
    response_model=InvestigationResultsRollup,
)
async def investigation_results_rollup(
    investigation_id: str,
    db: AsyncSession = Depends(get_db),
    service: StatisticsApplicationService = Depends(statistics_service),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> InvestigationResultsRollup:
    """Roll up rater results across all experiments in an investigation's scope."""
    try:
        return await service.investigation_results_rollup(db=db, investigation_id=investigation_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.post("/ratings/import", response_model=RatingImportResult)
async def import_ratings(
    payload: RatingImportRequest,
    db: AsyncSession = Depends(get_db),
    service: RatingImportApplicationService = Depends(rating_import_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="import")),
) -> RatingImportResult:
    """Bulk-import offline rater ratings (research-manager action)."""
    rows = [
        OfflineRatingRow(
            packet_code=row.packet_code,
            rater_name=row.rater_name,
            overall_score=row.overall_score,
            rubric_scores=dict(row.rubric_scores),
            notes=row.notes,
        )
        for row in payload.ratings
    ]
    return await service.import_ratings(db=db, rows=rows)


@router.get(
    "/experiments/{experiment_id}/blinding-key",
    response_model=list[BlindingKeyRowResponse],
)
async def get_experiment_blinding_key(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: BlindingKeyService = Depends(blinding_key_service),
    _actor: Actor = Depends(requires(obj="auth/user:*", act="read")),
) -> list[BlindingKeyRowResponse]:
    """RESEARCHER/ADMIN-ONLY de-anonymisation key for printed offline worksheets.

    Recomputes each assigned rater's deterministic candidate order so the
    researcher can resolve "Candidate A on Dr. X's printout of packet EPK-…" back
    to its condition (C0–C3 / P0–P1) when transcribing offline ratings. Gated on
    ``auth/user:*, read`` — raters never hold it; serving this to a rater would
    unblind the study.
    """
    try:
        rows = await service.experiment_blinding_key(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return [
        BlindingKeyRowResponse(
            rater_id=row.rater_id,
            rater_name=row.rater_name,
            hypothesis=row.hypothesis,
            group=row.group,
            packet_code=row.packet_code,
            evaluation_packet_id=row.evaluation_packet_id,
            candidate_label=row.candidate_label,
            condition_code=row.condition_code,
        )
        for row in rows
    ]


@router.get("/experiments/{experiment_id}/export")
async def export_experiment_dataset(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: ExportApplicationService = Depends(export_service),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> ExperimentDataset:
    """Flat H1/H2/source-audit rating rows for analysis (protocol §8 export schemas)."""
    try:
        return await service.export_experiment_dataset(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


# --- Source-grounding audit lane (C2-C4) ---


@router.post("/audit/build", response_model=SourceAuditBuildResponse)
async def build_source_audit(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: AuditApplicationService = Depends(audit_service),
    _actor: Actor = Depends(requires(obj="audit:*", act="build")),
) -> SourceAuditBuildResponse:
    """Materialise source-grounding audit items for an experiment's C2-C4 runs (idempotent)."""
    try:
        result = await service.build_source_audit_items(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return SourceAuditBuildResponse.model_validate(result)


@router.get("/audit/pack.pdf")
async def download_source_audit_pack(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: AuditApplicationService = Depends(audit_service),
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
) -> Response:
    """Download the offline source-grounding audit pack PDF for an experiment."""
    try:
        pdf_bytes, filename = await service.export_source_audit_pack(
            db=db, experiment_id=experiment_id
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"content-disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/audit/items", response_model=list[SourceAuditQueueItemResponse])
async def list_audit_items(
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: AuditApplicationService = Depends(audit_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> list[SourceAuditQueueItemResponse]:
    items = await service.list_audit_queue(db=db, rater_id=rater_id)
    return [SourceAuditQueueItemResponse.model_validate(item) for item in items]


@router.get("/audit/items/{audit_item_id}", response_model=SourceAuditItemDetailResponse)
async def get_audit_item(
    audit_item_id: str,
    rater_id: str,
    db: AsyncSession = Depends(get_db),
    service: AuditApplicationService = Depends(audit_service),
    _actor: Actor = Depends(requires(obj="rating:*", act="read")),
) -> SourceAuditItemDetailResponse:
    try:
        detail = await service.get_audit_item_detail(
            db=db, audit_item_id=audit_item_id, rater_id=rater_id
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return SourceAuditItemDetailResponse.model_validate(detail)


@router.put(
    "/audit/items/{audit_item_id}/ratings",
    response_model=SourceAuditRatingResponse,
)
async def save_audit_rating(
    audit_item_id: str,
    payload: SourceAuditRatingSaveRequest,
    db: AsyncSession = Depends(get_db),
    service: AuditApplicationService = Depends(audit_service),
    raters: EvaluationApplicationService = Depends(evaluation_service),
    actor: Actor = Depends(requires(obj="rating:*", act="create")),
) -> SourceAuditRatingResponse:
    """Submit / revise a source-audit rating. Rater identity from the actor."""
    try:
        rater = await raters.runtime.rater_for_actor_or_error(db=db, actor=actor)
        saved = await service.save_audit_rating(
            db=db,
            audit_item_id=audit_item_id,
            rater_id=rater.rater_id,
            payload=payload,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return SourceAuditRatingResponse.model_validate(saved)


# --- Rater assignments (Phase H) ---


def _assignment_response(
    assignment: RaterAssignment, experiment_id: str, rater_id: str
) -> RaterAssignmentResponse:
    """Shape an assignment row + the (resolved) experiment / rater public ids."""
    return RaterAssignmentResponse(
        assignment_id=assignment.assignment_id,
        experiment_id=experiment_id,
        rater_id=rater_id,
        hypothesis=assignment.hypothesis,
        scope_id=assignment.scope_id,
        is_adjudicator=assignment.is_adjudicator,
    )


@router.get(
    "/experiments/{experiment_id}/assignments",
    response_model=ExperimentAssignmentsResponse,
)
async def list_experiment_assignments(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    _actor: Actor = Depends(requires(obj="assignment:*", act="read")),
) -> ExperimentAssignmentsResponse:
    """Every assignment slot for one experiment, grouped H1 / H2 / audit.

    Drives the admin "Assign raters" picker: each slot reports the raters
    already on it plus the protocol capacity, so the UI can render "1 / 3"
    style counters without re-counting on the client.
    """
    try:
        view = await service.experiment_assignments(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return ExperimentAssignmentsResponse(
        experiment_id=view.experiment_id,
        h1=(
            H1AssignmentSlotResponse(
                lesson_period_id=view.h1.lesson_period_id,
                lesson_title=view.h1.lesson_title,
                raters=[_assigned_rater(r) for r in view.h1.raters],
                capacity=view.h1.capacity,
            )
            if view.h1 is not None
            else None
        ),
        h2=[
            H2AssignmentSlotResponse(
                focal_case_id=slot.focal_case_id,
                student_id=slot.student_id,
                student_full_name=slot.student_full_name,
                focal_case_type=slot.focal_case_type,
                raters=[_assigned_rater(r) for r in slot.raters],
                capacity=slot.capacity,
            )
            for slot in view.h2
        ],
        audit=[
            AuditAssignmentSlotResponse(
                audit_item_id=slot.audit_item_id,
                raters=[_assigned_rater(r) for r in slot.raters],
                adjudicators=[_assigned_rater(r) for r in slot.adjudicators],
                capacity=slot.capacity,
                adjudicator_capacity=slot.adjudicator_capacity,
            )
            for slot in view.audit
        ],
    )


def _assigned_rater(rater: AssignedRater) -> AssignedRaterResponse:
    """Application dataclass → API response."""
    return AssignedRaterResponse(
        assignment_id=rater.assignment_id,
        rater_id=rater.rater_id,
        display_name=rater.display_name,
        is_adjudicator=rater.is_adjudicator,
    )


@router.post(
    "/experiments/{experiment_id}/assignments/h1",
    response_model=RaterAssignmentResponse,
)
async def assign_rater_h1(
    experiment_id: str,
    payload: RaterAssignmentH1Request,
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    actor: Actor = Depends(requires(obj="assignment:*", act="create")),
) -> RaterAssignmentResponse:
    """Assign one rater to one H1 lesson — atomic for the lesson's C0–C3 packets."""
    try:
        assignment = await service.assign_h1(
            db=db,
            experiment_id=experiment_id,
            rater_public_id=payload.rater_id,
            lesson_period_id=payload.lesson_period_id,
            assigned_by=actor.auth_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return _assignment_response(assignment, experiment_id, payload.rater_id)


@router.post(
    "/experiments/{experiment_id}/assignments/h2",
    response_model=RaterAssignmentResponse,
)
async def assign_rater_h2(
    experiment_id: str,
    payload: RaterAssignmentH2Request,
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    actor: Actor = Depends(requires(obj="assignment:*", act="create")),
) -> RaterAssignmentResponse:
    """Assign one rater to one H2 focal learner — atomic for their P0 + P1."""
    try:
        assignment = await service.assign_h2(
            db=db,
            experiment_id=experiment_id,
            rater_public_id=payload.rater_id,
            focal_case_id=payload.focal_case_id,
            assigned_by=actor.auth_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return _assignment_response(assignment, experiment_id, payload.rater_id)


@router.post(
    "/experiments/{experiment_id}/assignments/bundle",
    response_model=RaterAssignmentBundleResponse,
)
async def assign_rater_bundle(
    experiment_id: str,
    payload: RaterAssignmentBundleRequest,
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    actor: Actor = Depends(requires(obj="assignment:*", act="create")),
) -> RaterAssignmentBundleResponse:
    """Assign one rater to the experiment's whole scope (lesson + every focal case).

    Idempotent per scope; per-scope caps still apply. Run it once per rater —
    three raters gives every candidate its 3 expert ratings (protocol target).
    """
    try:
        counts = await service.assign_experiment_bundle(
            db=db,
            experiment_id=experiment_id,
            rater_public_id=payload.rater_id,
            include_audit=payload.include_audit,
            assigned_by=actor.auth_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return RaterAssignmentBundleResponse(
        experiment_id=experiment_id,
        rater_id=payload.rater_id,
        h1_assigned=counts["h1"],
        h2_assigned=counts["h2"],
        audit_assigned=counts["audit"],
    )


@router.post(
    "/audit-items/{audit_item_id}/assignments",
    response_model=RaterAssignmentResponse,
)
async def assign_rater_audit(
    audit_item_id: str,
    payload: RaterAssignmentAuditRequest,
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    actor: Actor = Depends(requires(obj="assignment:*", act="create")),
) -> RaterAssignmentResponse:
    """Assign a rater to a source-audit item (or as its adjudicator)."""
    try:
        assignment = await service.assign_audit(
            db=db,
            audit_item_id=audit_item_id,
            rater_public_id=payload.rater_id,
            is_adjudicator=payload.is_adjudicator,
            assigned_by=actor.auth_id,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    # The experiment id isn't in the URL; service resolves it but we don't need it
    # in the response — the assignment id + scope is enough for clients.
    return RaterAssignmentResponse(
        assignment_id=assignment.assignment_id,
        experiment_id="",
        rater_id=payload.rater_id,
        hypothesis=assignment.hypothesis,
        scope_id=assignment.scope_id,
        is_adjudicator=assignment.is_adjudicator,
    )


@router.get("/my-queue", response_model=MyQueueResponse)
async def my_rater_queue(
    db: AsyncSession = Depends(get_db),
    service: RaterAssignmentService = Depends(rater_assignment_service),
    actor: Actor = Depends(requires(obj="assignment:*", act="read")),
) -> MyQueueResponse:
    """The actor-rater's assignments grouped by hypothesis (drives their landing).

    Researchers / admins hit this and get an empty queue — they don't rate,
    they assign; the gate accepts them but the actor has no bound rater profile.
    """
    if actor.teacher_id is None:
        raise HTTPException(status_code=401, detail="not_authenticated")
    rater = await service.repository.get_rater_by_user_id(db, user_id=actor.teacher_id)
    if rater is None:
        return MyQueueResponse(rater_id="", h1=[], h2=[], audit=[])
    queue = await service.my_queue(db=db, rater=rater)
    return MyQueueResponse(
        rater_id=queue.rater_id,
        h1=[MyQueueLineResponse(**line.__dict__) for line in queue.h1],
        h2=[MyQueueLineResponse(**line.__dict__) for line in queue.h2],
        audit=[MyQueueLineResponse(**line.__dict__) for line in queue.audit],
    )
