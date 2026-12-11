"""A lesson chat's to-do list, stored on the chat."""

from __future__ import annotations

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import RevisionThread
from app.domains.content_engine.application.chat_todo import clean_todo


async def todo_of(db: AsyncSession, chat_id: str) -> list[str]:
    """The chat's to-do list; empty when nothing waits."""
    stored = await db.scalar(
        select(RevisionThread.todo).where(RevisionThread.revision_thread_id == chat_id)
    )
    return clean_todo(stored)


async def write_todo(db: AsyncSession, chat_id: str, todo: list[str]) -> None:
    """Store the chat's whole list."""
    await db.execute(
        update(RevisionThread)
        .where(RevisionThread.revision_thread_id == chat_id)
        .values(todo=todo or None)
    )
