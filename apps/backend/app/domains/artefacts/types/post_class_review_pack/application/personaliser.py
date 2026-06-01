"""P1 personaliser (learner-state-plan.md §8, eval-plan §17).

Transforms one teacher-approved BASE study-pack section into a learner-specific
section using the objective-indexed learner state + the derived section policy.
The lesson objective and section identity are preserved BY CONSTRUCTION (the
orchestrator re-attaches them); the LLM only re-writes the learner-facing blocks
within the policy's allowances.

P0 (reuse base, no LLM) is handled by the caller — it simply reuses the base
section unchanged. Only P1 calls this module.
"""

from __future__ import annotations

import logging
import re
import uuid
from typing import cast

import dspy
from pydantic import BaseModel, ConfigDict, Field

from app.config import CONFIG
from app.domains.artefacts.types.post_class_review_pack.application.item_writer import (
    ReviewPackItemOutput,
)
from app.domains.artefacts.types.post_class_review_pack.application.personalisation import (
    SectionPersonalisationPolicy,
)
from app.domains.learner_state.domain.models import ObjectiveLearnerState
from app.shared.json_types import JsonObject


class BaseStudyPackSection(BaseModel):
    """The approved base section handed to the personaliser (input only)."""

    model_config = ConfigDict(extra="forbid")

    section_id: str
    lesson_objective_id: str | None = None
    objective_text: str | None = None
    title: str | None = None
    subject: str | None = None
    grade: str | None = None
    topic: str | None = None
    subtopic: str | None = None
    blocks: list[JsonObject] = Field(default_factory=list)


class PersonaliseStudyPackSectionSignature(dspy.Signature):
    """Personalise one teacher-approved base study-pack section for a focal learner.

    Preserve the lesson objective, the section's purpose, and the curriculum
    scope. You may ONLY adjust, per the section_policy: explanation density and
    support, worked-example presence, practice difficulty, hint availability,
    feedback depth, and misconception repair. Do NOT change the objective, invent
    materials, or add content outside the approved scope. When the policy sets
    misconception_repair, add a short correction targeting the learner's
    misconception. Emit only explanation, worked_example, and practice blocks.
    """

    base_section: BaseStudyPackSection = dspy.InputField(
        desc="Approved base section to adapt. Preserve its objective and purpose."
    )
    objective_state: ObjectiveLearnerState = dspy.InputField(
        desc="The focal learner's state for this section's objective."
    )
    section_policy: SectionPersonalisationPolicy = dspy.InputField(
        desc="Allowed adaptation policy derived from the learner state. Obey it."
    )
    output: ReviewPackItemOutput = dspy.OutputField(
        desc="Personalised learner-facing blocks preserving the lesson objective."
    )


class StudyPackPersonaliser:
    """P1: adapt a base section under its policy (objective preserved by caller)."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.predict = dspy.ChainOfThought(PersonaliseStudyPackSectionSignature)
        self.logger = logging.getLogger(__name__)

    async def personalise(
        self,
        *,
        base_section: BaseStudyPackSection,
        objective_state: ObjectiveLearnerState,
        policy: SectionPersonalisationPolicy,
    ) -> list[JsonObject]:
        with dspy.settings.context(lm=self.lm):
            result = await self.predict.acall(
                base_section=base_section,
                objective_state=objective_state,
                section_policy=policy,
            )
        return self._normalize(result.output)

    def _normalize(self, output: ReviewPackItemOutput) -> list[JsonObject]:
        blocks: list[JsonObject] = []
        for item in output.items:
            payload = cast(JsonObject, item.model_dump(mode="json"))
            block_type = str(payload.get("type") or "ITEM")
            payload["id"] = payload.get("id") or f"{block_type[:4].upper()}-{uuid.uuid4().hex}"
            for key in ("content", "markdown", "question", "answer", "problem", "final_answer"):
                value = payload.get(key)
                if isinstance(value, str):
                    payload[key] = re.sub(r"\\\\", r"\\", value)
            blocks.append(payload)
        return blocks
