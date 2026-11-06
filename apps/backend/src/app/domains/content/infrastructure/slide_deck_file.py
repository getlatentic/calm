"""A stored slide deck as the bytes of a PowerPoint file, laid out as its plugin says."""

from __future__ import annotations

import asyncio

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.application.records import ContentRecord
from app.domains.content.application.service import ContentService
from app.domains.content.domain.plugins import PluginFiles
from app.domains.content.domain.types import SLIDE_DECK_TYPE
from app.domains.content.infrastructure.slide_deck_layout import (
    LAYOUT_FILE,
    LayoutError,
    SlideLayout,
    layout_of,
)
from app.domains.content.infrastructure.slide_deck_pptx import build_pptx, deck_slides

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"


async def _layout_plugin(
    catalogue: ContentCatalogue, db: AsyncSession, record: ContentRecord
) -> PluginFiles | None:
    """The plugin the deck was made with, else the one the type has now; the first with a layout.

    A deck made before its plugin said how to lay slides out has the current plugin's layout.
    """
    made_with = record.provenance.get("spec_revision")
    revisions = [made_with] if isinstance(made_with, int) else []
    revisions.append((await catalogue.current(db, SLIDE_DECK_TYPE)).revision)
    for revision in revisions:
        plugin = await catalogue.plugin_files(db, SLIDE_DECK_TYPE, revision)
        if plugin is not None and LAYOUT_FILE in plugin.files:
            return plugin
    return None


async def deck_layout(
    catalogue: ContentCatalogue, db: AsyncSession, record: ContentRecord
) -> SlideLayout:
    """How the deck's slides are laid out; ``ContentError`` when its plugin does not say."""
    try:
        return layout_of(await _layout_plugin(catalogue, db, record))
    except LayoutError as error:
        raise ContentError(409, f"slide_deck_layout_unavailable:{error}") from error


async def deck_file(
    service: ContentService, catalogue: ContentCatalogue, db: AsyncSession, content_id: str
) -> bytes:
    """The deck's PowerPoint file; ``ContentError`` when the content is not a deck, or is empty."""
    item = await service.get(db, content_id)
    if item.record.type != SLIDE_DECK_TYPE:
        raise ContentError(409, "not_a_slide_deck")
    slides = deck_slides(item.content)
    if not slides:
        raise ContentError(409, "slide_deck_is_empty")
    layout = await deck_layout(catalogue, db, item.record)
    # Drawings are compiled by TeX, which blocks: keep the event loop free.
    return await asyncio.to_thread(build_pptx, slides, layout)
