"""Write and revise a lesson-note draft with DSPy."""

from __future__ import annotations

import dspy

from app.domains.artefacts.core.domain.specification import ArtefactSpec
from app.domains.artefacts.types.lesson_note_draft.application.draft import (
    NoteLesson,
    NoteStepInput,
)
from app.domains.artefacts.types.lesson_note_draft.domain.note import NoteStep, NoteStepDraft


class WriteNoteStep(dspy.Signature):
    """Write the part of the lesson note artefact_spec describes, for ONE lesson step.

    Follow every requirement in artefact_spec exactly. Draw only on the lesson and the
    step you are given.
    """

    artefact_spec: ArtefactSpec = dspy.InputField(desc="The brief to follow exactly.")
    lesson: NoteLesson = dspy.InputField(desc="The lesson this step belongs to.")
    step: NoteStepInput = dspy.InputField(desc="The plan step to write the note for.")
    part: NoteStepDraft = dspy.OutputField(desc="This step's part of the note.")


class ReviseLessonNote(dspy.Signature):
    """Apply the teacher's instruction to the lesson-note draft.

    Change only what the instruction asks for, in the part it points to if it points to
    one. Keep every other part as it is, and keep following every requirement in
    artefact_spec. Return every part, in the same order.
    """

    artefact_spec: ArtefactSpec = dspy.InputField(desc="The brief the note follows.")
    current_parts: list[NoteStep] = dspy.InputField(desc="The note as it stands.")
    highlighted_part: str = dspy.InputField(desc="The part the teacher pointed to, if any.")
    instruction: str = dspy.InputField(desc="What the teacher wants changed.")
    revised_parts: list[NoteStepDraft] = dspy.OutputField(
        desc="Every part, revised where the instruction asks, in the same order."
    )
    change_summary: str = dspy.OutputField(desc="One sentence saying what changed.")


class DSPyNoteStepWriter:
    """One chain-of-thought call per step."""

    def __init__(self, *, lm: dspy.BaseLM) -> None:
        self._lm = lm
        self._write = dspy.ChainOfThought(WriteNoteStep)

    async def write(
        self, *, brief: ArtefactSpec, lesson: NoteLesson, step: NoteStepInput
    ) -> NoteStepDraft:
        with dspy.settings.context(lm=self._lm):
            result = await self._write.acall(artefact_spec=brief, lesson=lesson, step=step)
        part: NoteStepDraft = result.part
        return part


class DSPyLessonNoteReviser:
    """One chain-of-thought call over the whole note."""

    def __init__(self, *, lm: dspy.BaseLM) -> None:
        self._lm = lm
        self._revise = dspy.ChainOfThought(ReviseLessonNote)

    async def revise(
        self,
        *,
        brief: ArtefactSpec,
        current_parts: list[NoteStep],
        highlighted_part: str,
        instruction: str,
    ) -> tuple[list[NoteStepDraft], str]:
        with dspy.settings.context(lm=self._lm):
            result = await self._revise.acall(
                artefact_spec=brief,
                current_parts=current_parts,
                highlighted_part=highlighted_part,
                instruction=instruction,
            )
        return list(result.revised_parts), str(result.change_summary)
