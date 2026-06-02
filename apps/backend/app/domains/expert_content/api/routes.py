"""Read access to source textbook records — backs the clickable lesson-plan references."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.expert_content.models.textbook import TextbookRecord

router = APIRouter(prefix="/artefacts/textbook-records", tags=["expert-content"])


class TextbookRecordResponse(BaseModel):
    """A single source textbook chunk, for the "click a reference to read it" view."""

    record_id: str
    record_type: str
    chapter_id: str | None = None
    chapter_title: str | None = None
    heading: str | None = None
    content: str
    source_html_path: str | None = None
    source_anchor_id: str | None = None


def _heading(heading_path: object) -> str | None:
    """Flatten a record's heading_path (list/dict of labels) into a readable trail."""
    if isinstance(heading_path, list):
        parts = [
            str(item.get("label") or item.get("title") or "").strip()
            if isinstance(item, dict)
            else str(item).strip()
            for item in heading_path
        ]
        trail = " › ".join(part for part in parts if part)
        return trail or None
    if isinstance(heading_path, dict):
        label = heading_path.get("label") or heading_path.get("title")
        return str(label).strip() if label else None
    return None


def _content(record: TextbookRecord) -> str:
    """Prefer human content; for exercises stitch the prompt + answer; else retrieval text."""
    if record.content_text and record.content_text.strip():
        return record.content_text
    parts = [record.prompt_text, record.answer_text]
    stitched = "\n\n".join(part for part in parts if part and part.strip())
    if stitched:
        return stitched
    return record.retrieval_text or ""


@router.get("/{record_id}", response_model=TextbookRecordResponse)
async def get_textbook_record(
    record_id: str,
    db: AsyncSession = Depends(get_db),
) -> TextbookRecordResponse:
    """Return one source textbook record's content by its record id (e.g. ch02-b005)."""
    record = (
        await db.execute(select(TextbookRecord).where(TextbookRecord.record_id == record_id))
    ).scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=404, detail="textbook_record_not_found")
    return TextbookRecordResponse(
        record_id=record.record_id,
        record_type=record.record_type,
        chapter_id=record.chapter_id,
        chapter_title=record.chapter_title,
        heading=_heading(record.heading_path),
        content=_content(record),
        source_html_path=record.source_html_path,
        source_anchor_id=record.source_anchor_id,
    )
