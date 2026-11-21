"""Save a finished plan draft as the lesson's plan: a draft plan version for the teacher.

The sections are put together into the plan, and the plan is checked and saved exactly as a
teacher's own plan is, so it becomes a draft the teacher approves. A plan written from a
document is saved as the teacher's; one written from the curriculum is also held to the
spec's requirements.
"""

from __future__ import annotations

from calm.drafts.draft import Draft, DraftError
from calm.engine.drafting.planning import Planning, PlanRefusedError
from calm.json_types import JsonObject
from calm.lesson_plan.plan_sections import (
    AssembledPlan,
    ObjectiveSection,
    assemble_plan,
    issue_lines,
)
from calm.specification.parts import Unit
from calm.specification.specification import ContentSpecification


def assembled(draft: Draft) -> AssembledPlan:
    lesson = next((part for unit, part in draft.written() if unit.unit is Unit.LESSON), None)
    sections = [
        ObjectiveSection(unit.unit_id, unit.label, part)
        for unit, part in draft.written()
        if unit.unit is Unit.CURRICULUM_OBJECTIVE
    ]
    return assemble_plan(lesson, sections)


#: How a plan is recorded among plan versions: written from a teacher's document, or by the app.
DOCUMENT_IMPORT = "document_import"
GENERATED = "generated"


def session_of(draft: Draft) -> str:
    if draft.session_id is None:
        raise DraftError("a lesson plan is written for a lesson period")
    return draft.session_id


class PlanDestination:
    def __init__(self, planning: Planning) -> None:
        self._planning = planning

    async def preview(self, draft: Draft) -> JsonObject:
        return assembled(draft).content

    async def save(self, draft: Draft, spec: ContentSpecification, generator: JsonObject) -> str:
        plan = assembled(draft)
        try:
            if draft.saved_as is not None:
                return await self._planning.revise(
                    draft.saved_as,
                    session_of(draft),
                    plan.content,
                    generator=generator,
                    based_on=draft.based_on,
                    made_in=draft.made_in,
                )
            return await self._planning.save(
                session_of(draft),
                plan.content,
                draft.author,
                source_type=DOCUMENT_IMPORT if draft.source else GENERATED,
                generator=generator,
                made_in=draft.made_in,
            )
        except PlanRefusedError as error:
            lines = issue_lines(error.issues, plan.places)
            raise DraftError("the plan cannot be saved yet: " + "; ".join(lines)) from error
