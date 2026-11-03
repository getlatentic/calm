"""A stored slide deck as the bytes of a PowerPoint file."""

from __future__ import annotations

import asyncio

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.errors import ContentError
from app.domains.content.application.service import ContentService
from app.domains.content.domain.types import SLIDE_DECK_TYPE
from app.domains.content.infrastructure.slide_deck_pptx import build_pptx, deck_slides

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"


async def deck_file(service: ContentService, db: AsyncSession, content_id: str) -> bytes:
    """The deck's PowerPoint file; ``ContentError`` when the content is not a deck, or is empty."""
    item = await service.get(db, content_id)
    if item.record.type != SLIDE_DECK_TYPE:
        raise ContentError(409, "not_a_slide_deck")
    slides = deck_slides(item.content)
    if not slides:
        raise ContentError(409, "slide_deck_is_empty")
    # Drawings are compiled by TeX, which blocks: keep the event loop free.
    return await asyncio.to_thread(build_pptx, slides)
