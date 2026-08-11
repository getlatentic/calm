"""Compose a section by writing it to a draft through tools, block by block.

The evidence channel is untouched, so this is an arm at every condition — only
the output channel moves.
"""

from __future__ import annotations

import asyncio
from typing import cast

import dspy

from app.domains.experiments.study_pack.agentic_generation import Toolset, run_agent
from app.domains.experiments.study_pack.generation import (
    GenerateStudyPackSectionSignature,
    StudyPackSectionGenerator,
    normalise_section,
    prompt_evidence,
    prompt_lesson,
    prompt_unit,
)
from app.domains.experiments.study_pack.level_signatures import (
    ReadGroundedSectionSignature,
    signature_for,
)
from app.domains.experiments.study_pack.requests import (
    PracticeItem,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.tracing import record, termination_of, trajectory_of

# "visual" is absent: figures are attached from the lesson plan after generation.
AUTHORABLE: tuple[str, ...] = ("explanation", "worked_example")

COMPOSE_TASK = """

Write the section by calling the tools, not by describing it. Set the title, write
the instructional support, then the worked examples, then the practice. Re-read your
draft before you finish and revise anything that falls short: teach every part of
what you were given, and never stop early because the draft already looks long enough.

Each practice question is added with the answer it is checked against. You do not
place the answers — they are collected after the activities for you.
"""


class SectionDraft:
    """The draft the composer writes into, and the section it becomes."""

    def __init__(self, unit: StudyPackGenerationUnit) -> None:
        self.unit = unit
        self.title = ""
        self.blocks: list[StudyPackBlock] = []
        self.practice: list[PracticeItem] = []

    def as_file(self) -> str:
        lines = [f"# {self.title}" if self.title else "# (no title yet)", ""]
        for block in self.blocks:
            lines.extend([f"[{block.block_id}] ({block.block_type})", block.text, ""])
        for item in self.practice:
            lines.append(f"[{item.item_id}] (practice)")
            lines.extend([item.prompt, f"answer: {item.answer}", ""])
        return "\n".join(lines).rstrip() + "\n"

    def add_practice(self, prompt: str, answer: str, worked_solution: str | None) -> str:
        item_id = f"{self.unit.unit_id}:p{len(self.practice)}"
        self.practice.append(
            PracticeItem(
                item_id=item_id,
                prompt=prompt.strip(),
                answer=answer.strip(),
                worked_solution=(worked_solution or "").strip() or None,
            )
        )
        return item_id

    def item(self, item_id: str) -> PracticeItem | None:
        return next((item for item in self.practice if item.item_id == item_id), None)

    def add(self, block_type: str, text: str) -> str:
        # One note per unit, so provenance is a fact about the unit rather than
        # something to ask the writer for block by block.
        block_id = f"{self.unit.unit_id}:b{len(self.blocks)}"
        self.blocks.append(
            StudyPackBlock(
                block_id=block_id,
                block_type=block_type,  # type: ignore[arg-type]
                text=text.strip(),
                lesson_objective_id=self.unit.lesson_objective_id,
                source_refs=[i.source_ref for i in self.unit.source_evidence if i.source_ref],
            )
        )
        return block_id

    def block(self, block_id: str) -> StudyPackBlock | None:
        return next((block for block in self.blocks if block.block_id == block_id), None)

    def to_section(self) -> StudyPackSectionOutput:
        return StudyPackSectionOutput(
            section_id=self.unit.unit_id,
            title=self.title or self.unit.objective_text or "Revision section",
            lesson_objective_id=self.unit.lesson_objective_id,
            blocks=self.blocks,
            practice=self.practice,
        )


def composition_tools(draft: SectionDraft) -> list:
    """The whole roster: title, the instructional stream, and the practice stream."""
    return [*_instruction_tools(draft), *_practice_tools(draft)]


def _instruction_tools(draft: SectionDraft) -> list:
    # These docstrings are prompt text: dspy renders them as the tool roster.

    def set_title(title: str) -> str:
        """Set the learner-facing section title. Call once, before writing blocks."""
        draft.title = title.strip()
        return f"Title set to {draft.title!r}."

    def add_block(block_type: str, text: str) -> str:
        """Append one instructional block to the draft and return its id.

        block_type is one of: explanation, worked_example. Practice is added with
        add_practice, which takes the answer alongside the question.
        """
        if block_type not in AUTHORABLE:
            return f"Unknown block_type {block_type!r}. Use one of: {', '.join(AUTHORABLE)}."
        if not text.strip():
            return "Refused: a block must carry text."
        return f"Added {draft.add(block_type, text)}."

    def read_draft() -> str:
        """Read the whole draft as written so far."""
        return draft.as_file()

    def revise_block(block_id: str, text: str) -> str:
        """Replace one block's text, leaving every other block untouched."""
        block = draft.block(block_id)
        if block is None:
            return f"No block {block_id!r}. Call read_draft to see what exists."
        block.text = text.strip()
        return f"Revised {block_id}."

    return [set_title, add_block, read_draft, revise_block]


def _practice_tools(draft: SectionDraft) -> list:
    def add_practice(prompt: str, answer: str, worked_solution: str = "") -> str:
        """Append one practice question and the answer the learner checks it against.

        Do not write the answer into the question, and do not add an answers section
        of your own: the answers are collected after the activities for you. Give a
        worked_solution where the answer alone would not show the learner what to do.
        """
        if not prompt.strip():
            return "Refused: a practice item must carry a question."
        if not answer.strip():
            return "Refused: a practice item must carry the answer it is checked against."
        return f"Added {draft.add_practice(prompt, answer, worked_solution)}."

    def revise_practice(item_id: str, prompt: str, answer: str, worked_solution: str = "") -> str:
        """Replace one practice item, leaving every other item untouched."""
        item = draft.item(item_id)
        if item is None:
            return f"No practice item {item_id!r}. Call read_draft to see what exists."
        item.prompt, item.answer = prompt.strip(), answer.strip()
        item.worked_solution = worked_solution.strip() or None
        return f"Revised {item_id}."

    return [add_practice, revise_practice]


def composition_signature(base: type[dspy.Signature]) -> type[dspy.Signature]:
    """The level's signature with its ``section`` output replaced by ``done``."""
    signature = base.delete("section").append(
        "done",
        dspy.OutputField(desc="True once the whole section is written into the draft."),
        type_=bool,
    )
    return cast(
        "type[dspy.Signature]", signature.with_instructions(base.instructions + COMPOSE_TASK)
    )


class ComposingStudyPackSectionGenerator:
    """Drop-in generator whose sections are written through tools, not returned."""

    def __init__(
        self,
        *,
        lm: dspy.BaseLM,
        signature_mode: str = "leveled",
        reader: Toolset | None = None,
        max_iters: int = 16,
        loop: type[dspy.Module] = dspy.ReAct,
    ) -> None:
        self.lm = lm
        self.signature_mode = signature_mode
        # ``ReAct`` asks for the next turn as TEXT fields and parses them back, so a
        # model that echoes the tool call and its observation into the response — which
        # gpt-oss does on a long composition — produces several concatenated JSON
        # objects and the turn is unparseable. ``ReActV2`` makes tool_calls a real
        # output field, so there is no text field left to pollute.
        self.loop = loop
        # With a reader the evidence is READ rather than packed, so the level's
        # ``lesson_content`` field is replaced by the tools that fetch it.
        self.reader = reader
        self.max_iters = max_iters

    def signature(self, request: StudyPackGenerationRequest) -> type[dspy.Signature]:
        if self.reader and request.profile.retrieval.enabled:
            return composition_signature(ReadGroundedSectionSignature)
        base = (
            signature_for(request.profile)
            if self.signature_mode == "leveled"
            else GenerateStudyPackSectionSignature
        )
        return composition_signature(base)

    def inputs(
        self,
        request: StudyPackGenerationRequest,
        unit: StudyPackGenerationUnit,
        signature: type[dspy.Signature],
    ) -> dict:
        """Exactly what one composed C0-C3 call puts in front of the model.

        The evidence goes through :func:`prompt_evidence`, as every other path's
        does. Handing the pydantic items straight over sent the four empty
        catalogue keys this arm's siblings strip, against a field declared
        ``list[dict]`` — so dspy warned about the type on every grounded call and
        serialized the objects anyway. C2 and C3 are the conditions whose whole
        claim is that they read her note, and this is the arm they are run on.
        """
        evidence = prompt_evidence(unit.source_evidence)
        available = {
            "artefact_spec": request.artefact_spec,
            "policy": request.policy,
            "lesson_context": prompt_lesson(request.lesson_context),
            "unit_context": prompt_unit(unit),
            "lesson_content": evidence,
            "source_evidence": evidence,
        }
        return {name: available[name] for name in signature.input_fields if name in available}

    async def generate_section(
        self, *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
    ) -> StudyPackSectionOutput:
        draft = SectionDraft(unit)
        signature = self.signature(request)
        tools = composition_tools(draft)
        if self.reader:
            tools = tools + self.reader(request, unit)
        agent = self.loop(signature, tools=tools, max_iters=self.max_iters)
        result = await run_agent(agent, self.lm, self.inputs(request, unit, signature))
        record(
            {
                "kind": "compose",
                "unit_id": unit.unit_id,
                "blocks_written": len(draft.blocks),
                "termination": termination_of(result),
                "trajectory": trajectory_of(result),
            }
        )
        return normalise_section(draft.to_section(), unit)

    async def generate_pack(
        self, *, request: StudyPackGenerationRequest
    ) -> list[StudyPackSectionOutput]:
        sections = await asyncio.gather(
            *(self.generate_section(request=request, unit=unit) for unit in request.units)
        )
        return list(sections)

    async def repair_section(self, **kwargs: object) -> StudyPackSectionOutput:
        """Repair stays packed: a minimal edit needs the failing text, not a research loop."""
        packed = StudyPackSectionGenerator(lm=self.lm)
        return await packed.repair_section(**kwargs)  # type: ignore[arg-type]
