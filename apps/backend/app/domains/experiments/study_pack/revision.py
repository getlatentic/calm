"""Study-pack reviser — one focused, coverage-preserving edit per feedback turn.

Mirrors the lesson-plan reviser (``lesson_plan/drafting/application/revision.py``)
for the conditioned study pack: it runs ``ReviseStudyPackSignature`` over the full
set of learner-facing sections, then deterministically forces objective coverage
and section identity back to the original so a wording tweak can never silently
drop or renumber an objective. Each LM call is tagged for the replay log.

This is the unit the HITL ``StudyPackRevisionExecutor`` calls; it never touches
the DB or the artefact manifest — it speaks only in ``StudyPackSectionOutput``.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

import dspy

from app.config import CONFIG
from app.domains.experiments.study_pack.generation import prompt_lesson
from app.domains.experiments.study_pack.requests import (
    LessonContextForGeneration,
    StudyPackSectionOutput,
)
from app.domains.replay.application.recorder import replay_context

logger = logging.getLogger(__name__)


class ReviseStudyPackSignature(dspy.Signature):
    """Apply ONE teacher instruction to an existing personalised study pack, minimally.

    You are an expert teacher revising a colleague's learner-facing study pack in
    response to a single piece of feedback. Rules:
    - Apply EXACTLY the requested change and nothing else. Preserve every other
      section, block and field verbatim, including section_id, block_id and
      lesson_objective_id so unchanged parts stay stable.
    - Keep full objective coverage: do not drop, merge or renumber sections or
      their lesson_objective_id unless the instruction explicitly asks you to.
    - If a highlighted part is given, scope the change to it; if it is empty, the
      instruction applies to the pack as a whole.
    - Keep any existing source_refs on a block unless the instruction changes its
      content; never invent new sources.
    - Output the COMPLETE revised pack as the full list of sections (not a diff,
      not a fragment).
    """

    lesson_context: dict = dspy.InputField(
        desc="Subject, grade, topic, subtopic, and lesson objectives for the pack."
    )
    current_sections: list[StudyPackSectionOutput] = dspy.InputField(
        desc="The full current study pack (every section) to revise."
    )
    highlighted_part = dspy.InputField(
        desc="The part the teacher highlighted (anchor + selected text); may be empty "
        "when the instruction applies to the whole pack."
    )
    revision_instruction = dspy.InputField(desc="The teacher's free-text change request.")
    conversation_summary = dspy.InputField(
        desc="Summary of earlier revision turns in this chat (empty on the first turn)."
    )

    revised_sections: list[StudyPackSectionOutput] = dspy.OutputField(
        desc="The complete revised pack — same sections/objectives, focused change applied."
    )
    change_summary: str = dspy.OutputField(
        desc="One short sentence describing what you changed (for the chat history)."
    )


@dataclass(frozen=True)
class StudyPackRevisionResult:
    """The outcome of one study-pack revision turn."""

    sections: list[StudyPackSectionOutput]
    change_summary: str


def _preserve_coverage(
    *,
    original: list[StudyPackSectionOutput],
    revised: list[StudyPackSectionOutput],
) -> list[StudyPackSectionOutput]:
    """Force the revised pack back onto the original objective set + identity.

    Takes the model's revised section per objective when it exists and is
    non-empty, otherwise keeps the original — so a turn can change content but can
    never drop an objective or change a section's stable ids.
    """
    revised_by_objective: dict[str, StudyPackSectionOutput] = {}
    for section in revised:
        if section.lesson_objective_id and section.blocks:
            revised_by_objective.setdefault(section.lesson_objective_id, section)

    out: list[StudyPackSectionOutput] = []
    for base in original:
        candidate = revised_by_objective.get(base.lesson_objective_id)
        if candidate is None:
            out.append(base)
            continue
        candidate.section_id = base.section_id
        candidate.lesson_objective_id = base.lesson_objective_id
        for block_index, block in enumerate(candidate.blocks):
            block.lesson_objective_id = base.lesson_objective_id
            if not block.block_id:
                block.block_id = f"{base.section_id}:b{block_index}"
        out.append(candidate)
    return out


class StudyPackSectionReviser:
    """Produce a new, coverage-preserving set of sections from the pack + one instruction."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.revise_module = dspy.ChainOfThought(ReviseStudyPackSignature)

    async def revise(
        self,
        *,
        current_sections: list[StudyPackSectionOutput],
        lesson_context: LessonContextForGeneration,
        highlighted_part: str,
        instruction: str,
        conversation_summary: str,
        correlation_id: str,
        thread_id: str,
    ) -> StudyPackRevisionResult:
        with replay_context(
            kind="study_pack_revision",
            correlation_id=correlation_id,
            thread_id=thread_id,
        ):
            with dspy.settings.context(lm=self.lm):
                result = await self.revise_module.acall(
                    lesson_context=prompt_lesson(lesson_context),
                    current_sections=current_sections,
                    highlighted_part=highlighted_part or "(none — whole-pack instruction)",
                    revision_instruction=instruction,
                    conversation_summary=conversation_summary or "(first turn)",
                )
        revised = list(getattr(result, "revised_sections", None) or [])
        sections = _preserve_coverage(original=current_sections, revised=revised)
        summary = str(getattr(result, "change_summary", "") or "Revised the study pack.")
        logger.info("study-pack revision produced %s section(s)", len(sections))
        return StudyPackRevisionResult(sections=sections, change_summary=summary)
