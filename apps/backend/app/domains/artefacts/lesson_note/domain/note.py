"""A lesson note: the subject content a teacher teaches, one markdown section per plan step.

A teacher writes one, a study's record carries one, or the app drafts one for the teacher to
check. All three are the same record; where it came from is its origin. Markdown is the
form a note is read in, by a teacher and by generation alike.
"""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

#: Where a lesson note came from: written by the teacher, carried by a study's record, or
#: drafted by the app. Only an approved note is ever read as the lesson's note.
Origin = Literal["teacher", "study_record", "generated"]


class NoteSection(BaseModel):
    """The note for one plan step."""

    model_config = ConfigDict(extra="forbid")

    step_id: str = Field(..., min_length=1)
    body: str = Field(..., min_length=1, description="The note, as markdown.")


class LessonNote(BaseModel):
    """The stored manifest of a lesson note."""

    model_config = ConfigDict(extra="forbid")

    artefact_type: Literal["lesson_note"] = "lesson_note"
    plan_version_id: str
    sections: list[NoteSection] = Field(default_factory=list)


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


#: A region of maths, where ``\n`` may begin a command such as ``\neq``.
_MATH = re.compile(r"(\$\$.*?\$\$|\$[^$]*\$)", re.DOTALL)
#: A written-out newline, not the start of a command: those go on in lowercase (``\newline``).
_WRITTEN_NEWLINE = re.compile(r"\\n(?![a-z])")


def with_line_breaks(text: str) -> str:
    r"""The text with each written-out ``\n`` made a line break, where it cannot be maths.

    A model writing a JSON string sometimes escapes its newlines twice, which leaves the two
    characters in the text. Maths keeps them: inside delimiters, and wherever they begin a
    command, since a source's own delimiters are not always paired.
    """
    return "".join(
        part if _MATH.fullmatch(part) else _WRITTEN_NEWLINE.sub("\n", part)
        for part in _MATH.split(text)
    )


class NoteStepDraft(BaseModel):
    """One step's note as the drafting model writes it, before it becomes markdown."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(..., min_length=1)
    teaching_points: list[str] = Field(
        ..., min_length=1, description="What to explain, in the order to explain it."
    )
    worked_examples: list[WorkedExample] = Field(default_factory=list)
    class_questions: list[ClassQuestion] = Field(default_factory=list)
    board_summary: str = Field(..., min_length=1, description="What stays on the board.")

    def as_markdown(self) -> str:
        """The note in the conventions a teacher's own note uses: headed parts, marked solutions."""
        parts = [f"#### {self.title}", "\n".join(f"- {point}" for point in self.teaching_points)]
        for number, example in enumerate(self.worked_examples, start=1):
            parts.append(
                f"#### Example {number}.\n\n{example.problem}\n\n**Solution**\n\n{example.solution}"
            )
        if self.class_questions:
            questions = "\n".join(
                f"{number}. {item.question} — *expected:* {item.expected_answer}"
                for number, item in enumerate(self.class_questions, start=1)
            )
            parts.append(f"#### Questions for the class\n\n{questions}")
        parts.append(f"#### On the board\n\n{self.board_summary}")
        return with_line_breaks("\n\n".join(parts))
