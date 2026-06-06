from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.evaluation.api.schemas import (
    EvaluationMetaResponse,
    EvaluationPacketQueueItemResponse,
    EvaluationRaterResponse,
    EvaluationRaterSessionRequest,
    EvaluationRatingResponse,
    H1PacketDetailResponse,
    H1PacketRatingSaveRequest,
    H2PacketDetailResponse,
    H2PacketRatingSaveRequest,
    RatingImportRequest,
    SourceAuditBuildResponse,
    SourceAuditItemDetailResponse,
    SourceAuditQueueItemResponse,
    SourceAuditRatingResponse,
    SourceAuditRatingSaveRequest,
)
from app.domains.evaluation.application.audit_service import AuditApplicationService
from app.domains.evaluation.application.export_schemas import ExperimentDataset
from app.domains.evaluation.application.export_service import ExportApplicationService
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
from app.domains.evaluation.application.service import (
    EvaluationApplicationError,
    EvaluationApplicationService,
)
from app.domains.evaluation.application.statistics_service import (
    StatisticsApplicationService,
)
from app.shared.auth import Actor, require_research_manager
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
) -> EvaluationRaterResponse:
    service = EvaluationApplicationService()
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


@router.get("/h1/packets", response_model=list[EvaluationPacketQueueItemResponse])
async def list_h1_packets(
    rater_id: str,
    db: AsyncSession = Depends(get_db),
) -> list[EvaluationPacketQueueItemResponse]:
    service = EvaluationApplicationService()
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
) -> list[EvaluationPacketQueueItemResponse]:
    service = EvaluationApplicationService()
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
) -> H1PacketDetailResponse:
    service = EvaluationApplicationService()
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
) -> Response:
    service = EvaluationApplicationService()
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
) -> H2PacketDetailResponse:
    service = EvaluationApplicationService()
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
) -> Response:
    service = EvaluationApplicationService()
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
    "/h1/packets/{evaluation_packet_id}/ratings/{rater_id}",
    response_model=EvaluationRatingResponse,
)
async def save_h1_rating(
    evaluation_packet_id: str,
    rater_id: str,
    payload: H1PacketRatingSaveRequest,
    db: AsyncSession = Depends(get_db),
) -> EvaluationRatingResponse:
    service = EvaluationApplicationService()
    try:
        saved = await service.save_rating(
            db=db,
            hypothesis=Hypothesis.H1,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
            rubric_scores=payload.rubric_scores,
            section_scores=None,
            diagnostic_scores=None,
            notes=payload.notes,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return EvaluationRatingResponse.model_validate(saved)


@router.put(
    "/h2/packets/{evaluation_packet_id}/ratings/{rater_id}",
    response_model=EvaluationRatingResponse,
)
async def save_h2_rating(
    evaluation_packet_id: str,
    rater_id: str,
    payload: H2PacketRatingSaveRequest,
    db: AsyncSession = Depends(get_db),
) -> EvaluationRatingResponse:
    service = EvaluationApplicationService()
    try:
        saved = await service.save_rating(
            db=db,
            hypothesis=Hypothesis.H2,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
            rubric_scores={},
            section_scores=[
                {
                    "section_id": score.section_id,
                    "learner_state_suitability": score.learner_state_suitability,
                    "scaffolding_appropriateness": score.scaffolding_appropriateness,
                    "challenge_calibration": score.challenge_calibration,
                    "misconception_support": score.misconception_support,
                    "objective_preservation": score.objective_preservation,
                }
                for score in payload.section_scores
            ],
            diagnostic_scores={},
            notes=payload.notes,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return EvaluationRatingResponse.model_validate(saved)


@router.get("/summary")
async def evaluation_summary(
    artefact_id: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> JsonObject:
    service = EvaluationApplicationService()
    return await service.summary(db=db, artefact_id=artefact_id)


@router.get("/experiments/{experiment_id}/ratings", response_model=ExperimentRatingsSummary)
async def experiment_ratings_summary(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExperimentRatingsSummary:
    """Rater-rating progress for a study (research results dashboard)."""
    service = StatisticsApplicationService()
    try:
        return await service.experiment_ratings_summary(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.get("/experiments/{experiment_id}/statistics", response_model=ExperimentStatistics)
async def experiment_statistics(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExperimentStatistics:
    """H1/H2 hypothesis tests + inter-rater reliability for the results dashboard."""
    service = StatisticsApplicationService()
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
) -> InvestigationResultsRollup:
    """Roll up rater results across all experiments in an investigation's scope."""
    service = StatisticsApplicationService()
    try:
        return await service.investigation_results_rollup(db=db, investigation_id=investigation_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.post("/ratings/import", response_model=RatingImportResult)
async def import_ratings(
    payload: RatingImportRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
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
    return await RatingImportApplicationService().import_ratings(db=db, rows=rows)


@router.get("/experiments/{experiment_id}/export")
async def export_experiment_dataset(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExperimentDataset:
    """Flat H1/H2/source-audit rating rows for analysis (protocol §8 export schemas)."""
    service = ExportApplicationService()
    try:
        return await service.export_experiment_dataset(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


# --- Source-grounding audit lane (C2-C4) ---


@router.post("/audit/build", response_model=SourceAuditBuildResponse)
async def build_source_audit(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> SourceAuditBuildResponse:
    """Materialise source-grounding audit items for an experiment's C2-C4 runs (idempotent)."""
    service = AuditApplicationService()
    try:
        result = await service.build_source_audit_items(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return SourceAuditBuildResponse.model_validate(result)


@router.get("/audit/pack.pdf")
async def download_source_audit_pack(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Download the offline source-grounding audit pack PDF for an experiment."""
    service = AuditApplicationService()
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
) -> list[SourceAuditQueueItemResponse]:
    service = AuditApplicationService()
    items = await service.list_audit_queue(db=db, rater_id=rater_id)
    return [SourceAuditQueueItemResponse.model_validate(item) for item in items]


@router.get("/audit/items/{audit_item_id}", response_model=SourceAuditItemDetailResponse)
async def get_audit_item(
    audit_item_id: str,
    rater_id: str,
    db: AsyncSession = Depends(get_db),
) -> SourceAuditItemDetailResponse:
    service = AuditApplicationService()
    try:
        detail = await service.get_audit_item_detail(
            db=db, audit_item_id=audit_item_id, rater_id=rater_id
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return SourceAuditItemDetailResponse.model_validate(detail)


@router.put(
    "/audit/items/{audit_item_id}/ratings/{rater_id}",
    response_model=SourceAuditRatingResponse,
)
async def save_audit_rating(
    audit_item_id: str,
    rater_id: str,
    payload: SourceAuditRatingSaveRequest,
    db: AsyncSession = Depends(get_db),
) -> SourceAuditRatingResponse:
    service = AuditApplicationService()
    try:
        saved = await service.save_audit_rating(
            db=db,
            audit_item_id=audit_item_id,
            rater_id=rater_id,
            scores={
                "source_relevance": payload.source_relevance,
                "support_sufficiency": payload.support_sufficiency,
                "faithfulness": payload.faithfulness,
                "scope_correctness": payload.scope_correctness,
            },
            notes=payload.notes,
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)
    return SourceAuditRatingResponse.model_validate(saved)
