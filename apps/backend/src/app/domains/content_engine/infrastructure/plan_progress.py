"""The lesson plan an agent has written so far, read from its open draft."""

from __future__ import annotations

from collections.abc import Callable

from calm.engine.drafting.plan_outline import PlanOutline, outline_of
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts

LESSON_PLAN_TYPE = "lesson-plan"


async def drafting_outline(db: AsyncSession, session_id: str) -> PlanOutline | None:
    """What the lesson's open plan draft sets out so far, or none when no draft is open."""
    draft = await SqlAlchemyDrafts(db).latest_open(LESSON_PLAN_TYPE, session_id)
    return outline_of(draft.units, draft.parts) if draft is not None else None


async def outline_being_written(
    db: AsyncSession, session_id: str, *, is_working: Callable[[str], bool]
) -> PlanOutline | None:
    """What the plan says so far while a turn of the chat that opened its draft is writing it.

    A draft whose chat has stopped is not being written, so it shows nothing.
    """
    draft = await SqlAlchemyDrafts(db).latest_open(LESSON_PLAN_TYPE, session_id)
    if draft is None or draft.made_in is None or not is_working(draft.made_in):
        return None
    return outline_of(draft.units, draft.parts)
