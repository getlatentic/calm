"""Lenient content-block models for LLM study-pack output.

The canonical ContentBlock schemas are strict (extra="forbid"); LLMs intermittently
emit a stray field (e.g. a ``title`` on an explanation), which would otherwise
invalidate an entire generated section and force a fallback to ungenerated source
content. These lenient, type-discriminated mirrors ignore extra fields and are
normalised back into canonical, strict ContentBlocks — so one stray key never
discards a whole section. Shared by the base item writer (H1) and the P1
personaliser (H2).
"""

from __future__ import annotations

import uuid
from typing import Literal, cast

from pydantic import BaseModel, ConfigDict, Field

from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    ContentBlock,
    ExplanationBlock,
    PracticeBlock,
    WorkedExampleBlock,
    WorkedExampleStep,
)
from app.shared.json_types import JsonObject


class LenientExplanationBlock(BaseModel):
    model_config = ConfigDict(extra="ignore")
    type: Literal["explanation"] = "explanation"
    id: str | None = None
    content: str = ""


class LenientWorkedExampleStep(BaseModel):
    model_config = ConfigDict(extra="ignore")
    label: str = ""
    content: str = ""


class LenientWorkedExampleBlock(BaseModel):
    model_config = ConfigDict(extra="ignore")
    type: Literal["worked_example"] = "worked_example"
    id: str | None = None
    problem: str = ""
    steps: list[LenientWorkedExampleStep] = Field(default_factory=list)
    final_answer: str = ""


class LenientPracticeBlock(BaseModel):
    model_config = ConfigDict(extra="ignore")
    type: Literal["practice"] = "practice"
    id: str | None = None
    question: str = ""
    answer: str = ""
    hints: list[str] | None = None
    lesson_objective_id: str | None = None


LenientBlock = LenientExplanationBlock | LenientWorkedExampleBlock | LenientPracticeBlock


def canonical_block(block: LenientBlock) -> JsonObject | None:
    """Coerce one lenient block into a canonical strict ContentBlock payload.

    Returns None for a degenerate block (empty explanation content, incomplete
    worked example, or practice missing question/answer) so callers can drop it.
    """
    block_id = block.id or f"{block.type[:4].upper()}-{uuid.uuid4().hex}"
    if isinstance(block, LenientExplanationBlock):
        if not block.content.strip():
            return None
        model: ContentBlock = ExplanationBlock(
            id=block_id, type="explanation", content=block.content
        )
    elif isinstance(block, LenientWorkedExampleBlock):
        steps = [
            WorkedExampleStep(label=step.label or "Step", content=step.content)
            for step in block.steps
            if step.content.strip()
        ]
        if not block.problem.strip() or not steps or not block.final_answer.strip():
            return None
        model = WorkedExampleBlock(
            id=block_id,
            type="worked_example",
            problem=block.problem,
            steps=steps,
            final_answer=block.final_answer,
        )
    else:
        if not block.question.strip() or not block.answer.strip():
            return None
        model = PracticeBlock(
            id=block_id,
            type="practice",
            question=block.question,
            answer=block.answer,
            hints=block.hints,
            lesson_objective_id=block.lesson_objective_id,
        )
    return cast(JsonObject, model.model_dump(mode="json"))


def normalize_lenient_blocks(blocks: list[LenientBlock]) -> list[JsonObject]:
    """Coerce lenient LLM blocks into canonical payloads, dropping degenerate ones."""
    normalized: list[JsonObject] = []
    for block in blocks:
        payload = canonical_block(block)
        if payload is not None:
            normalized.append(payload)
    return normalized
