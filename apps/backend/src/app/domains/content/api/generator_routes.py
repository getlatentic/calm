"""The Generators list over HTTP, a page at a time."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.api.schemas import GeneratorResponse
from app.domains.content.application.generator_rows import GeneratorRow, generator_rows
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.paging import Page, PageRequest, page_request

router = APIRouter(prefix="/content/generators", tags=["content"])


class GeneratorRowResponse(GeneratorResponse):
    """One generator of one content type, and whether it may be made the default."""

    type: str
    type_label: str
    locked: bool

    @classmethod
    def of_row(cls, row: GeneratorRow) -> GeneratorRowResponse:
        return cls(
            **GeneratorResponse.of(row.binding).model_dump(),
            type=row.type_slug,
            type_label=row.type_label,
            locked=row.locked,
        )


@router.get("", response_model=Page[GeneratorRowResponse])
async def list_generators(
    request: PageRequest = Depends(page_request),
    _actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> Page[GeneratorRowResponse]:
    """One page of every live content type's generators.

    Cut from the full list in memory: an engine type's one generator has no row to page in SQL,
    and the list is bounded by the content types installed.
    """
    rows = await generator_rows(build_content_catalogue(), db)
    page = rows[request.offset : request.offset + request.page_size]
    return Page.of([GeneratorRowResponse.of_row(row) for row in page], len(rows), request)
