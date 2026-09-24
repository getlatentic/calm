"""The parts of a lesson-note draft, as the model writes them and as they are stored."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class WorkedExample(BaseModel):
    """A problem with its solution worked through."""

    model_config = ConfigDict(extra="forbid")

    problem: str = Field(..., min_length=1)
    solution: str = Field(..., min_length=1, description="The working, step by step.")


class ClassQuestion(BaseModel):
    """A question for the teacher to ask, with the answer the class should reach."""

    model_config = ConfigDict(extra="forbid")

    question: str = Field(..., min_length=1)
    expected_answer: str = Field(..., min_length=1)


class NoteStepDraft(BaseModel):
    """One step's part of the note, as the model writes it."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=1)
    teaching_points: list[str] = Field(
        ..., min_length=1, description="What to explain, in the order to explain it."
    )
    worked_examples: list[WorkedExample] = Field(default_factory=list)
    class_questions: list[ClassQuestion] = Field(default_factory=list)
    board_summary: str = Field(..., min_length=1, description="What stays on the board.")


class NoteStep(NoteStepDraft):
    """One step's part of the note, tied to the plan step and objective it was written for."""

    step_id: str
    lesson_objective_id: str | None = None
    objective_text: str = ""


class LessonNoteDraft(BaseModel):
    """The stored manifest of a lesson-note draft."""

    model_config = ConfigDict(extra="forbid")

    artefact_type: Literal["lesson_note_draft"] = "lesson_note_draft"
    plan_version_id: str
    lesson_title: str = ""
    subject: str = ""
    grade: str = ""
    topic: str = ""
    steps: list[NoteStep] = Field(default_factory=list)
