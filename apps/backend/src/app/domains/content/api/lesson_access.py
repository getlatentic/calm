"""Whose lesson a request is about: the lesson as its routes name it, if the caller may see it."""

from __future__ import annotations

import uuid

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.application.ownership import (
    teacher_owns_lesson_period,
)
from app.domains.content_engine.infrastructure.lesson_chat import lesson_key
from app.shared.auth import Actor
from app.shared.roles import ROLE_TEACHER


async def owned_lesson(actor: Actor, db: AsyncSession, lesson_id: str) -> str:
    """The lesson as its chats name it; refused if there is none or it is not the teacher's."""
    key = lesson_key(lesson_id)
    if key is None:
        raise HTTPException(status_code=404, detail="lesson_not_found")
    if actor.role == ROLE_TEACHER and actor.teacher_id is not None:
        if not await teacher_owns_lesson_period(
            db, teacher_id=actor.teacher_id, lesson_period_id=uuid.UUID(key)
        ):
            raise HTTPException(status_code=403, detail="not_your_class")
    return key
