"""Draft a lesson note from an approved plan: one part per plan step, written concurrently.

The draft reads the plan and nothing else. The teacher's own note is never an input, so
the draft cannot restate it, and it is stored as its own kind so it can never become the
source a grounded generation cites.
"""

from __future__ import annotations

import asyncio
from typing import Protocol

from pydantic import BaseModel, ConfigDict

from app.domains.artefacts.core.domain.specification import ArtefactSpec, MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.lesson_note_draft.domain.note import (
    LessonNoteDraft,
    NoteStep,
    NoteStepDraft,
)
from app.shared.json_types import JsonObject
from app.shared.readers import reader_for
from app.shared.session_plan_view import SessionPlanView


class NoteLesson(BaseModel):
    """What the whole lesson tells every step's writer."""

    model_config = ConfigDict(extra="forbid")

    subject: str
    grade: str
    topic: str
    title: str
    entry_behaviour: list[str]
    instructional_materials: list[str]


class NoteStepInput(BaseModel):
    """One plan step, as the writer is given it."""

    model_config = ConfigDict(extra="forbid")

    step_id: str
    step_kind: str
    lesson_objective_id: str | None
    objective_text: str
    title: str
    content: str
    activities: list[JsonObject]


class NoteStepWriter(Protocol):
    """Writes one step's part of the note."""

    async def write(
        self, *, brief: ArtefactSpec, lesson: NoteLesson, step: NoteStepInput
    ) -> NoteStepDraft: ...


def note_inputs(plan: SessionPlanView) -> tuple[NoteLesson, list[NoteStepInput]]:
    """The lesson and its steps in plan order, reading plan fields only."""
    objectives = {
        objective.lesson_objective_id: objective.objective_text or ""
        for objective in plan.lesson_plan_objectives
    }
    lesson = NoteLesson(
        subject=plan.subject or "",
        grade=plan.grade or "",
        topic=plan.topic or plan.subtopic or "",
        title=plan.title or plan.topic or "",
        entry_behaviour=list(plan.entry_behaviour),
        instructional_materials=list(plan.instructional_materials),
    )
    steps = [
        NoteStepInput(
            step_id=step.step_id,
            step_kind=step.step_kind,
            lesson_objective_id=step.lesson_objective_id,
            objective_text=objectives.get(step.lesson_objective_id or "", ""),
            title=step.title or "",
            content=step.content or "",
            activities=list(step.activities),
        )
        for step in plan.steps
    ]
    return lesson, steps


class DraftLessonNote:
    """Write every step's part against the registered brief and assemble the manifest."""

    def __init__(self, writer: NoteStepWriter) -> None:
        self._writer = writer

    async def draft(
        self,
        *,
        plan: SessionPlanView,
        plan_version_id: str,
        specification: MaterialSpecification,
    ) -> LessonNoteDraft:
        lesson, steps = note_inputs(plan)
        if not steps:
            raise ValueError("plan_has_no_steps")
        if specification.kind is not ArtefactType.LESSON_NOTE_DRAFT:
            raise ValueError(f"not_a_lesson_note_draft_specification:{specification.kind.value}")
        brief = specification.brief(reader_for(lesson.grade))
        written = await asyncio.gather(
            *(self._writer.write(brief=brief, lesson=lesson, step=step) for step in steps)
        )
        return LessonNoteDraft(
            plan_version_id=plan_version_id,
            lesson_title=lesson.title,
            subject=lesson.subject,
            grade=lesson.grade,
            topic=lesson.topic,
            steps=[
                NoteStep(
                    **part.model_dump(),
                    step_id=step.step_id,
                    lesson_objective_id=step.lesson_objective_id,
                    objective_text=step.objective_text,
                )
                for step, part in zip(steps, written, strict=True)
            ],
        )
