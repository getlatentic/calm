"""The textbook passages behind lesson-plan citations, read from ``textbook_records``.

A plan cites a record as ``"<title> (<record-id>)"``; a material grounded in the plan quotes the
record's passage, not its title.
"""

from __future__ import annotations

from collections.abc import Sequence

from calm.sources import reference_record_id
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.expert_content.models.textbook import TextbookRecord


class SqlAlchemyExcerpts:
    """``Excerpts`` over one session; the caller owns the transaction."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def excerpts_for(self, references: Sequence[str]) -> dict[str, str]:
        return await resolve_reference_excerpts(self._db, list(references))


async def resolve_reference_excerpts(db: AsyncSession, references: list[str]) -> dict[str, str]:
    """record_id -> the record's passage text, for every resolvable reference.

    ``prompt_text`` is the LM-ready rendering of a record; falls back to
    ``content_text`` / ``retrieval_text``. References whose id has no record
    simply don't appear in the map (callers keep the citation string).
    """
    record_ids = {
        record_id for record_id in (reference_record_id(ref) for ref in references) if record_id
    }
    if not record_ids:
        return {}
    rows = (
        await db.execute(select(TextbookRecord).where(TextbookRecord.record_id.in_(record_ids)))
    ).scalars()
    excerpts: dict[str, str] = {}
    for record in rows:
        text = (record.prompt_text or record.content_text or record.retrieval_text or "").strip()
        if text:
            excerpts[record.record_id] = text
    return excerpts
