from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.evaluation.api.schemas import (
    EvaluationPacketQueueItemResponse,
    EvaluationRaterResponse,
    EvaluationRaterSessionRequest,
    EvaluationRatingResponse,
    H1PacketDetailResponse,
    H1PacketRatingSaveRequest,
    H2PacketDetailResponse,
    H2PacketRatingSaveRequest,
    RatingImportRequest,
    RatingImportResponse,
)
from app.domains.evaluation.application.service import (
    EvaluationApplicationError,
    EvaluationApplicationService,
    OfflineRatingRow,
)
from app.domains.experiments.domain.types import Hypothesis
from app.shared.json_types import JsonObject

router = APIRouter(prefix="/evaluation", tags=["evaluation"])


def _raise_http_error(error: EvaluationApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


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
                    "scaffolding_or_didactical_appropriateness": (
                        score.scaffolding_or_didactical_appropriateness
                    ),
                    "misconception_targeted_support": score.misconception_targeted_support,
                    "objective_preservation": score.objective_preservation,
                }
                for score in payload.section_scores
            ],
            diagnostic_scores={"clarity": payload.clarity},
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


@router.get("/experiments/{experiment_id}/ratings")
async def experiment_ratings_summary(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> JsonObject:
    """Rater-rating progress for a study (research results dashboard)."""
    service = EvaluationApplicationService()
    try:
        return await service.experiment_ratings_summary(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.get("/experiments/{experiment_id}/statistics")
async def experiment_statistics(
    experiment_id: str,
    db: AsyncSession = Depends(get_db),
) -> JsonObject:
    """H1/H2 hypothesis tests + inter-rater reliability for the results dashboard."""
    service = EvaluationApplicationService()
    try:
        return await service.experiment_statistics(db=db, experiment_id=experiment_id)
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.get("/investigations/{investigation_id}/results")
async def investigation_results_rollup(
    investigation_id: str,
    db: AsyncSession = Depends(get_db),
) -> JsonObject:
    """Roll up rater results across all experiments in an investigation's scope."""
    service = EvaluationApplicationService()
    try:
        return await service.investigation_results_rollup(
            db=db, investigation_id=investigation_id
        )
    except EvaluationApplicationError as error:
        _raise_http_error(error)


@router.post("/ratings/import", response_model=RatingImportResponse)
async def import_ratings(
    payload: RatingImportRequest,
    db: AsyncSession = Depends(get_db),
) -> RatingImportResponse:
    """Bulk-import offline rater ratings (research-manager action).

    NOTE: this is a research-manager action; enforcing a research-manager role here
    needs a real auth/user model (the app only carries a teacher_code today).
    """
    service = EvaluationApplicationService()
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
    result = await service.import_ratings(db=db, rows=rows)
    return RatingImportResponse.model_validate(result)
