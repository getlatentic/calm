"""Investigation routes: a study scoping a workspace + multiple lessons.

Registered BEFORE the experiments router in main.py so `GET /experiments/
investigations` isn't captured by `GET /experiments/{experiment_id}`.
"""

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, NoReturn

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.experiments.api.schemas import (
    InvestigationCreateRequest,
    InvestigationDetailResponse,
    InvestigationEndRequest,
    InvestigationLessonResponse,
    InvestigationLessonsUpdateRequest,
    InvestigationSummaryResponse,
)
from app.domains.experiments.application.investigation_service import (
    InvestigationApplicationService,
)
from app.domains.experiments.application.service import ExperimentApplicationError
from app.shared.auth import Actor, require_research_manager

if TYPE_CHECKING:
    # Used only in type annotations on the route's private DTO converters
    # (``_summary``, ``_detail``). Hoisted under ``TYPE_CHECKING`` to keep
    # ``api ↛ models`` clean — transport code may shape ORM rows into
    # response DTOs but must not depend on the ORM at runtime.
    from app.domains.experiments.infrastructure.models import Investigation
from app.shared.json_types import JsonObject

router = APIRouter(prefix="/experiments/investigations", tags=["investigations"])


def _raise_http_error(error: ExperimentApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


def _summary(investigation: Investigation, lesson_count: int) -> InvestigationSummaryResponse:
    return InvestigationSummaryResponse(
        investigation_id=investigation.investigation_id,
        investigation_code=investigation.investigation_code,
        title=investigation.title,
        teacher_workspace_id=investigation.teacher_workspace_id,
        status=investigation.status,
        lesson_count=lesson_count,
        ended_at=investigation.ended_at,
        ended_by=investigation.ended_by,
        created_at=investigation.created_at,
    )


def _int(value: object) -> int:
    return value if isinstance(value, int) else 0


def _detail(investigation: Investigation, detail: JsonObject) -> InvestigationDetailResponse:
    raw_lessons = detail.get("lessons", [])
    lessons = [
        InvestigationLessonResponse.model_validate(lesson)
        for lesson in (raw_lessons if isinstance(raw_lessons, list) else [])
    ]
    return InvestigationDetailResponse(
        investigation_id=investigation.investigation_id,
        investigation_code=investigation.investigation_code,
        title=investigation.title,
        teacher_workspace_id=investigation.teacher_workspace_id,
        status=investigation.status,
        lesson_count=_int(detail.get("lesson_count", 0)),
        experiment_count=_int(detail.get("experiment_count", 0)),
        ended_at=investigation.ended_at,
        ended_by=investigation.ended_by,
        created_at=investigation.created_at,
        lessons=lessons,
    )


@router.post("", response_model=InvestigationDetailResponse)
async def create_investigation(
    payload: InvestigationCreateRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> InvestigationDetailResponse:
    service = InvestigationApplicationService()
    try:
        investigation = await service.create_investigation(
            db=db,
            teacher_workspace_id=payload.teacher_workspace_id,
            title=payload.title,
            lesson_period_ids=payload.lesson_period_ids,
        )
        detail = await service.build_detail(db=db, investigation=investigation)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return _detail(investigation, detail)


@router.get("", response_model=list[InvestigationSummaryResponse])
async def list_investigations(
    teacher_workspace_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[InvestigationSummaryResponse]:
    service = InvestigationApplicationService()
    rows = await service.list_investigations(db=db, teacher_workspace_id=teacher_workspace_id)
    return [_summary(investigation, count) for investigation, count in rows]


@router.get("/{investigation_id}", response_model=InvestigationDetailResponse)
async def get_investigation(
    investigation_id: str,
    db: AsyncSession = Depends(get_db),
) -> InvestigationDetailResponse:
    service = InvestigationApplicationService()
    try:
        investigation = await service.get_investigation(db=db, investigation_id=investigation_id)
        detail = await service.build_detail(db=db, investigation=investigation)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return _detail(investigation, detail)


@router.put("/{investigation_id}/lessons", response_model=InvestigationDetailResponse)
async def update_investigation_lessons(
    investigation_id: str,
    payload: InvestigationLessonsUpdateRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> InvestigationDetailResponse:
    service = InvestigationApplicationService()
    try:
        investigation = await service.update_investigation_lessons(
            db=db,
            investigation_id=investigation_id,
            lesson_period_ids=payload.lesson_period_ids,
        )
        detail = await service.build_detail(db=db, investigation=investigation)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return _detail(investigation, detail)


@router.post("/{investigation_id}/end", response_model=InvestigationDetailResponse)
async def end_investigation(
    investigation_id: str,
    payload: InvestigationEndRequest,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(require_research_manager),
) -> InvestigationDetailResponse:
    service = InvestigationApplicationService()
    try:
        investigation = await service.end_investigation(
            db=db, investigation_id=investigation_id, ended_by=payload.ended_by
        )
        detail = await service.build_detail(db=db, investigation=investigation)
    except ExperimentApplicationError as error:
        _raise_http_error(error)
    return _detail(investigation, detail)
