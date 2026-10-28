"""A slide deck as a PowerPoint file."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.api.routes import owned_record
from app.domains.content.infrastructure.slide_deck_pptx import build_pptx, deck_slides
from app.domains.content.infrastructure.wiring import build_content_service
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/content", tags=["content-slides"])

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"


@router.get("/{content_id}/slides.pptx")
async def download_slide_deck(
    content_id: str,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> Response:
    record = await owned_record(actor, db, content_id)
    if record.type != "slide-deck":
        raise HTTPException(status_code=409, detail="not_a_slide_deck")
    slides = deck_slides((await build_content_service().get(db, content_id)).content)
    if not slides:
        raise HTTPException(status_code=409, detail="slide_deck_is_empty")
    # Drawings are compiled by TeX, which blocks: keep the event loop free.
    deck = await asyncio.to_thread(build_pptx, slides)
    return Response(
        deck,
        media_type=PPTX,
        headers={"Content-Disposition": f'attachment; filename="{content_id}.pptx"'},
    )
