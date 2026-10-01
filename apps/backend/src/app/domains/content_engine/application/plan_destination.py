"""Save a finished plan draft as the lesson's plan: a draft plan version for the teacher.

The sections are put together into the plan, and the plan is checked and saved exactly as a
teacher's own plan is, so it becomes a draft the teacher approves.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.parts import Unit
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.artefacts.types.lesson_plan.domain.plan_sections import (
    AssembledPlan,
    ObjectiveSection,
    assemble_plan,
    issue_lines,
)
from app.domains.content_engine.application.planning_ports import Planning, PlanRefusedError
from app.domains.content_engine.domain.draft import Draft, DraftError
from app.shared.json_types import JsonObject


def _assembled(draft: Draft) -> AssembledPlan:
    lesson = next((part for unit, part in draft.written() if unit.unit is Unit.LESSON), None)
    sections = [
        ObjectiveSection(unit.unit_id, unit.label, part)
        for unit, part in draft.written()
        if unit.unit is Unit.CURRICULUM_OBJECTIVE
    ]
    return assemble_plan(lesson, sections)


def _session(draft: Draft) -> str:
    if draft.session_id is None:
        raise DraftError("a lesson plan is written for a lesson period")
    return draft.session_id


class PlanDestination:
    def __init__(self, planning: Planning) -> None:
        self._planning = planning

    async def issues(self, db: AsyncSession, draft: Draft) -> list[str]:
        plan = _assembled(draft)
        found = await self._planning.issues(db, _session(draft), plan.content)
        return issue_lines(found, plan.places)

    def preview(self, draft: Draft) -> JsonObject:
        return _assembled(draft).content

    async def save(self, db: AsyncSession, draft: Draft, spec: ContentSpecification) -> str:
        plan = _assembled(draft)
        try:
            return await self._planning.save(db, _session(draft), plan.content, draft.author)
        except PlanRefusedError as error:
            lines = issue_lines(error.issues, plan.places)
            raise DraftError("the plan cannot be saved yet: " + "; ".join(lines)) from error
