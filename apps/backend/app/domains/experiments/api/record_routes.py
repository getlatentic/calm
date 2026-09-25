"""GET an experiment's record: where its notes came from, who rated them, and the ratings."""

from __future__ import annotations

from dataclasses import asdict
from datetime import datetime
from typing import TYPE_CHECKING, NoReturn

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.experiments.api.deps import experiment_access_reader, study_record_reader
from app.domains.experiments.application.authorization import (
    ExperimentAccessReader,
    ExperimentAuthorization,
)
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.study_record import StudyRecordReader
from app.shared.auth import Actor, get_actor
from app.shared.authz import requires

if TYPE_CHECKING:
    from app.domains.experiments.infrastructure.models import Experiment

router = APIRouter(prefix="/experiments", tags=["experiments"])


class DatasetReleaseResponse(BaseModel):
    repo: str
    revision: str
    provenance_sha256: str


class StudySourceResponse(BaseModel):
    datasets: list[DatasetReleaseResponse]
    importer_sha256: str
    imported_at: datetime


class GenerationRecordResponse(BaseModel):
    hypothesis: str
    model_name: str | None
    prompt_version: str | None
    notes: int


class ProvenanceResponse(BaseModel):
    source: StudySourceResponse | None
    generation: list[GenerationRecordResponse]


class RatedSetResponse(BaseModel):
    part: int
    rater: str
    rater_name: str
    packet: str
    delivery_order: int
    note_id: str
    condition: str | None
    draw: int | None
    other_note_id: str | None
    learner_id: str | None
    state: str
    date_completed: str | None


class ComparedLessonResponse(BaseModel):
    experiment_id: str
    experiment_code: str


class RaterScheduleResponse(BaseModel):
    sets: list[RatedSetResponse]
    compared_lessons: list[ComparedLessonResponse]


class ConditionMeanResponse(BaseModel):
    condition: str
    criterion_id: str
    mean: float
    n: int


class ChoiceCountResponse(BaseModel):
    criterion_id: str
    favoured: str
    strength: str | None
    count: int


class StudyResultsResponse(BaseModel):
    part_1: list[ConditionMeanResponse]
    part_2: list[ChoiceCountResponse]


def _raise_http_error(error: ExperimentApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


async def _authorized(
    actor: Actor = Depends(get_actor),
    access: ExperimentAccessReader = Depends(experiment_access_reader),
    *,
    experiment_id: str,
) -> Experiment:
    try:
        return await ExperimentAuthorization(access).load_and_authorize_experiment(
            actor=actor, experiment_id=experiment_id
        )
    except ExperimentApplicationError as error:
        _raise_http_error(error)


@router.get("/{experiment_id}/provenance", response_model=ProvenanceResponse)
async def get_experiment_provenance(
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
    experiment: Experiment = Depends(_authorized),
    reader: StudyRecordReader = Depends(study_record_reader),
    db: AsyncSession = Depends(get_db),
) -> ProvenanceResponse:
    """The release an imported study came from, and the model and prompt behind each note."""
    provenance = await reader.provenance(
        db, experiment_db_id=experiment.id, investigation_db_id=experiment.investigation_db_id
    )
    return ProvenanceResponse.model_validate(asdict(provenance))


@router.get("/{experiment_id}/rater-schedule", response_model=RaterScheduleResponse)
async def get_rater_schedule(
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
    experiment: Experiment = Depends(_authorized),
    reader: StudyRecordReader = Depends(study_record_reader),
    db: AsyncSession = Depends(get_db),
) -> RaterScheduleResponse:
    """Who rated the lesson in the study, set by set, and which lessons Part 2 compared."""
    schedule = await reader.schedule(db, experiment.plan_version_id or "")
    return RaterScheduleResponse.model_validate(asdict(schedule))


@router.get("/{experiment_id}/study-results", response_model=StudyResultsResponse)
async def get_study_results(
    _actor: Actor = Depends(requires(obj="experiment:*", act="read")),
    experiment: Experiment = Depends(_authorized),
    reader: StudyRecordReader = Depends(study_record_reader),
    db: AsyncSession = Depends(get_db),
) -> StudyResultsResponse:
    """The lesson's study ratings described: Part 1 means by condition, Part 2 choices counted."""
    results = await reader.results(db, experiment.plan_version_id or "")
    return StudyResultsResponse.model_validate(asdict(results))
