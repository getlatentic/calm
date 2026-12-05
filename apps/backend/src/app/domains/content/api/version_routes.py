"""A content item's versions: every one made, which is approved, and the body of each."""

from __future__ import annotations

from calm.json_types import JsonObject
from calm.versions import left_out
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.api.routes import owned_record
from app.domains.content.application.errors import ContentError
from app.domains.content.infrastructure.wiring import build_content_service
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.schema_base import UtcDatetime

router = APIRouter(prefix="/content", tags=["content-versions"])


class VersionResponse(BaseModel):
    number: int
    #: The version it was made from; none for the first.
    based_on: int | None
    created_at: UtcDatetime | None
    created_by: str | None
    #: The chat that made it, when one did.
    chat_id: str | None
    summary: str | None
    #: The versions made beside it that it does not include.
    left_out: list[int]


class VersionsResponse(BaseModel):
    #: The version learners see; none until one is approved.
    approved: int | None
    #: Oldest first.
    versions: list[VersionResponse]


class VersionBodyResponse(BaseModel):
    number: int
    content: JsonObject


def _raise(error: ContentError) -> None:
    raise HTTPException(status_code=error.status_code, detail=error.detail) from error


@router.get("/{content_id}/versions", response_model=VersionsResponse)
async def list_versions(
    content_id: str,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> VersionsResponse:
    await owned_record(actor, db, content_id)
    try:
        history = await build_content_service().history(db, content_id)
    except ContentError as error:
        _raise(error)
    return VersionsResponse(
        approved=history.approved,
        versions=[
            VersionResponse(
                number=version.number,
                based_on=version.based_on,
                created_at=version.created_at,
                created_by=version.created_by,
                chat_id=version.chat_id,
                summary=version.summary,
                left_out=left_out(history.versions, version.number),
            )
            for version in history.versions
        ],
    )


@router.get("/{content_id}/versions/{number}", response_model=VersionBodyResponse)
async def get_version(
    content_id: str,
    number: int,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> VersionBodyResponse:
    await owned_record(actor, db, content_id)
    try:
        body = await build_content_service().version_body(db, content_id, number)
    except ContentError as error:
        _raise(error)
    return VersionBodyResponse(number=number, content=body)
