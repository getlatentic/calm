"""A stored slide deck as the bytes of a PowerPoint file, made by the tool its plugin lists."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.application.records import ContentRecord
from app.domains.content.application.service import ContentService
from app.domains.content.domain.types import SLIDE_DECK_TYPE
from app.domains.content_engine.application.plugin_tools import (
    StoredFile,
    ToolAnswerError,
    ToolCaller,
    plugin_tool_file,
)
from app.domains.content_engine.infrastructure.tool_calls import ToolCallError

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"


async def _specs(
    catalogue: ContentCatalogue, db: AsyncSession, record: ContentRecord
) -> list[ContentSpecification]:
    """The spec the deck was made with, then the one the type has now.

    A deck made before its plugin listed a file tool is made into a file by the current one.
    """
    made_with = record.provenance.get("spec_revision")
    specs = (
        [await catalogue.revision(db, SLIDE_DECK_TYPE, made_with)]
        if isinstance(made_with, int)
        else []
    )
    return [*specs, await catalogue.current(db, SLIDE_DECK_TYPE)]


async def deck_file(
    service: ContentService,
    catalogue: ContentCatalogue,
    call: ToolCaller,
    db: AsyncSession,
    content_id: str,
) -> bytes:
    """The deck's PowerPoint file.

    ``ContentError`` when the content is not a deck, or the plugin's tool cannot make the file.
    """
    item = await service.get(db, content_id)
    if item.record.type != SLIDE_DECK_TYPE:
        raise ContentError(409, "not_a_slide_deck")
    made: StoredFile | None = None
    try:
        for spec in await _specs(catalogue, db, item.record):
            if made := await plugin_tool_file(spec, content_id, call):
                break
    except (ToolCallError, ToolAnswerError) as error:
        raise ContentError(409, f"slide_deck_file_unavailable:{error}") from error
    if made is None:
        raise ContentError(409, "slide_deck_file_unavailable:its plugin lists no file tool")
    return made.data
