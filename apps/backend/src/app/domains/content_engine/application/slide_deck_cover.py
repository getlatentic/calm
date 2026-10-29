"""The cover of a slide deck: the lesson's own title and objectives, set by the app, not written."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.content_destination import Extras
from app.domains.content_engine.application.drafting_ports import Lessons
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject, JsonValue


def slide_deck_cover(lessons: Lessons) -> Extras:
    """What a deck saves beside its slides: ``cover`` with title, subtitle and objectives."""

    async def cover(db: AsyncSession, draft: Draft) -> JsonObject:
        plan = (
            await lessons.plan(db, draft.plan_version_id)
            if draft.plan_version_id is not None
            else None
        )
        if plan is None or not (title := plan.title or plan.topic):
            return {}
        subtitle = " · ".join(
            part
            for part in (plan.subject, plan.grade, plan.topic)
            if part and part.casefold() != title.casefold()
        )
        objectives: list[JsonValue] = [
            objective.objective_text
            for objective in plan.lesson_plan_objectives
            if objective.objective_text
        ]
        return {"cover": {"title": title, "subtitle": subtitle, "objectives": objectives}}

    return cover
