"""A slide deck as a PowerPoint file: to a signed-in owner, or to the holder of a signed link."""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.api.routes import owned_record
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.types import SLIDE_DECK_TYPE
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.download_links import is_valid, secret_from_environment
from app.domains.content.infrastructure.slide_deck_file import PPTX, deck_file
from app.domains.content.infrastructure.wiring import (
    build_content_mcp_server,
    build_content_service,
)
from app.domains.content_engine.infrastructure.tool_calls import tool_caller
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/content", tags=["content-slides"])


async def _pptx(db: AsyncSession, content_id: str) -> Response:
    try:
        deck = await deck_file(
            build_content_service(),
            build_content_catalogue(),
            tool_caller(build_content_mcp_server),
            db,
            content_id,
        )
    except ContentError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error
    return Response(
        deck,
        media_type=PPTX,
        headers={"Content-Disposition": f'attachment; filename="{content_id}.pptx"'},
    )


@router.get("/{content_id}/slides.pptx")
async def download_slide_deck(
    content_id: str,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> Response:
    record = await owned_record(actor, db, content_id)
    if record.type != SLIDE_DECK_TYPE:
        raise HTTPException(status_code=409, detail="not_a_slide_deck")
    return await _pptx(db, content_id)


@router.get("/slide-decks/{content_id}.pptx")
async def download_slide_deck_by_link(
    content_id: str,
    expires: int,
    signature: str,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """The deck for a link the MCP server issued: the signature is the only check."""
    if not is_valid(secret_from_environment(), content_id, expires, signature, time.time()):
        raise HTTPException(status_code=403, detail="link_expired_or_invalid")
    return await _pptx(db, content_id)
