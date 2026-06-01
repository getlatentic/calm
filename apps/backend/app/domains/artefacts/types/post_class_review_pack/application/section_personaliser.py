"""P1 section personaliser (docs/learner-state-plan.md §8, eval-plan §17).

Adapts ONE approved base study-pack section for a focal learner using the
learner's objective-indexed state and the derived section policy. The lesson
objective, section identity, and curriculum scope are preserved — only
scaffolding, explanation density, worked-example support, practice difficulty,
hints, feedback depth, and misconception repair may change.

P0 does NOT use this module (the approved base section is reused unchanged); only
P1 calls the LLM here. On any failure the base section is returned unchanged so a
personalisation error never drops a section (objective preservation is absolute).
"""

from __future__ import annotations

import logging
from typing import cast

import dspy
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from app.config import CONFIG
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    ContentBlock,
    ExplanationBlock,
    PracticeBlock,
    WorkedExampleBlock,
)
from app.domains.artefacts.types.post_class_review_pack.application.lenient_blocks import (
    LenientBlock,
    normalize_lenient_blocks,
)
from app.domains.learner_state.domain.models import ObjectiveLearnerState
from app.domains.learner_state.domain.personalisation_policy import (
    SectionPersonalisationPolicy,
    policy_for_objective_state,
)
from app.shared.json_types import JsonObject

CONTENT_BLOCK_ADAPTER = TypeAdapter(ContentBlock)


class BaseSectionContext(BaseModel):
    """The approved base section handed to the personaliser."""

    section_id: str
    lesson_objective_id: str
    objective_text: str | None = None
    title: str | None = None
    blocks: list[ExplanationBlock | WorkedExampleBlock | PracticeBlock] = Field(
        default_factory=list
    )


class LearnerStateCard(BaseModel):
    """A compact view of the objective state shown to the personaliser."""

    lesson_objective_id: str
    band: str
    mastery_score: float | None = None
    confidence: str | None = None
    perceived_difficulty: str | None = None
    misconception_code: str | None = None
    misconception_description: str | None = None


class PersonalisedSectionOutput(BaseModel):
    """Personalised blocks tolerant of extra LLM fields.

    The blocks are deliberately lenient (extra fields ignored, type-discriminated)
    so a single stray key the model emits — e.g. a ``title`` on an explanation —
    does not invalidate the whole personalisation and force a base-pack fallback.
    They are normalised to canonical, strict ContentBlocks downstream.
    """

    model_config = ConfigDict(extra="ignore")

    blocks: list[LenientBlock] = Field(
        default_factory=list,
        description=(
            "Personalised learner-facing blocks for the SAME objective. "
            "Use explanation, worked_example, or practice blocks only."
        ),
    )


class PersonaliseStudyPackSectionSignature(dspy.Signature):
    """Personalise one approved base study-pack section for a focal learner.

    Preserve the same lesson objective, section purpose, and curriculum scope.
    Adapt only scaffolding, explanation density, worked-example support, practice
    difficulty, hints, feedback depth, and misconception repair — per the policy.
    Do NOT introduce new objectives or drop the section's objective.
    """

    base_section: BaseSectionContext = dspy.InputField(
        desc="Teacher-approved base section to adapt (preserve its objective)."
    )
    learner_state: LearnerStateCard = dspy.InputField(
        desc="Objective-indexed learner state for this section."
    )
    section_policy: SectionPersonalisationPolicy = dspy.InputField(
        desc="Allowed adaptation policy derived from the learner objective state."
    )
    prior_violations: list[str] = dspy.InputField(
        desc=(
            "Problems with your previous attempt to fix this time (empty on the first "
            "attempt). Address each one while still preserving the objective."
        ),
        default=[],
    )
    output: PersonalisedSectionOutput = dspy.OutputField(
        desc="Personalised section preserving the same lesson objective."
    )


class StudyPackSectionPersonaliser:
    """P1 personaliser for a single approved base section."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.personalise = dspy.ChainOfThought(PersonaliseStudyPackSectionSignature)
        self.logger = logging.getLogger(__name__)

    async def personalise_section(
        self,
        *,
        base_section: BaseSectionContext,
        objective_state: ObjectiveLearnerState,
        policy: SectionPersonalisationPolicy | None = None,
    ) -> list[JsonObject]:
        """Personalise one section with a bounded in-loop refine (cot + refine).

        Each attempt is checked against the same objective-preservation contract the
        validator enforces; any violations are fed back into the next attempt
        (prior_violations) and the best (fewest-violations) attempt is kept. This
        mirrors the lesson-plan pipeline's self-correction — the bake-off winner was
        cot+refine, not cot alone. Falls back to the approved base blocks if no
        attempt produces usable, objective-preserving content (the objective is
        never dropped).
        """
        resolved_policy = policy or policy_for_objective_state(objective_state)
        learner_card = self._learner_state_card(base_section, objective_state)
        best_blocks: list[JsonObject] | None = None
        best_violations: list[str] | None = None
        prior_violations: list[str] = []

        for _ in range(max(1, CONFIG.lesson_plan.max_refine_attempts)):
            blocks = await self._attempt(
                base_section=base_section,
                learner_card=learner_card,
                policy=resolved_policy,
                prior_violations=prior_violations,
            )
            if not blocks:
                continue
            violations = validate_objective_preservation(
                base_section=base_section, personalised_blocks=blocks
            )
            if best_violations is None or len(violations) < len(best_violations):
                best_blocks, best_violations = blocks, violations
            if not violations:
                return blocks
            prior_violations = violations  # feed the full violation set back

        if best_blocks is not None and not best_violations:
            return best_blocks
        # No clean attempt -> preserve the objective by reusing the approved base.
        return self._base_blocks(base_section)

    async def _attempt(
        self,
        *,
        base_section: BaseSectionContext,
        learner_card: LearnerStateCard,
        policy: SectionPersonalisationPolicy,
        prior_violations: list[str],
    ) -> list[JsonObject]:
        try:
            with dspy.settings.context(lm=self.lm):
                result = await self.personalise.acall(
                    base_section=base_section,
                    learner_state=learner_card,
                    section_policy=policy,
                    prior_violations=prior_violations,
                )
            return self._normalize_blocks(result.output.blocks)
        except Exception:
            self.logger.exception(
                "study_pack_section_personalise_failed",
                extra={"lesson_objective_id": base_section.lesson_objective_id},
            )
            return []

    def _learner_state_card(
        self,
        base_section: BaseSectionContext,
        objective_state: ObjectiveLearnerState,
    ) -> LearnerStateCard:
        return LearnerStateCard(
            lesson_objective_id=base_section.lesson_objective_id,
            band=objective_state.band,
            mastery_score=objective_state.mastery_score,
            confidence=objective_state.confidence,
            perceived_difficulty=objective_state.perceived_difficulty,
            misconception_code=objective_state.misconception_code,
            misconception_description=objective_state.misconception_description,
        )

    def _normalize_blocks(self, blocks: list[LenientBlock]) -> list[JsonObject]:
        """Coerce lenient LLM blocks into canonical, strict ContentBlock payloads.

        Degenerate blocks (e.g. an explanation with empty content) are dropped
        rather than emitted, so the section either personalises into valid blocks
        or the caller falls back to the approved base blocks.
        """
        return normalize_lenient_blocks(blocks)

    def _base_blocks(self, base_section: BaseSectionContext) -> list[JsonObject]:
        return [cast(JsonObject, block.model_dump(mode="json")) for block in base_section.blocks]


def validate_objective_preservation(
    *,
    base_section: BaseSectionContext,
    personalised_blocks: list[JsonObject],
) -> list[str]:
    """Check that a personalised section preserves its objective (eval-plan §20).

    Returns a list of violation messages (empty == valid). The section must keep
    its lesson objective and produce at least one block; any practice block that
    carries a lesson_objective_id must keep the section's objective.
    """
    violations: list[str] = []
    if not personalised_blocks:
        violations.append("personalised section produced no blocks")
    for block in personalised_blocks:
        block_objective = block.get("lesson_objective_id")
        if block_objective and block_objective != base_section.lesson_objective_id:
            violations.append(
                "personalised block references a different lesson objective: "
                f"{block_objective} != {base_section.lesson_objective_id}"
            )
    return violations
