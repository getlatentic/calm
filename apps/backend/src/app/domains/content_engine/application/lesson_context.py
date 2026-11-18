"""The lesson a plugin's tools read for a draft: its plan, and what the draft must agree with."""

from __future__ import annotations

from calm.drafts.draft import Draft
from calm.json_types import JsonObject, JsonValue
from calm.lesson_plan.session_plan_view import SessionPlanView
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.drafting_ports import Lessons


class LessonContext:
    def __init__(self, lessons: Lessons) -> None:
        self._lessons = lessons

    async def plan(self, db: AsyncSession, draft: Draft) -> SessionPlanView | None:
        if draft.plan_version_id is None:
            return None
        return await self._lessons.plan(db, draft.plan_version_id)

    async def source(self, db: AsyncSession, draft: Draft) -> JsonObject | None:
        """The lesson's approved note and its objectives, which a draft must agree with."""
        if draft.plan_version_id is None:
            return None
        plan = await self.plan(db, draft)
        by_step: dict[str, JsonValue] = {
            objective.lesson_objective_id: objective.objective_text or ""
            for objective in (plan.lesson_plan_objectives if plan else [])
        }
        return {
            "note": dict(await self._lessons.approved_note_sections(db, draft.plan_version_id)),
            "objectives": [text for text in by_step.values() if text],
            "objectives_by_step": by_step,
        }
