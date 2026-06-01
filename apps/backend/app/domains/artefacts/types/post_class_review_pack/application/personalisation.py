"""Section personalisation policy (learner-state-plan.md §7).

Maps an objective-indexed learner state to an explicit, auditable adaptation
policy for one base review-pack section. The policy is the contract the P1
personaliser obeys; it never changes the lesson objective or curriculum scope —
only scaffolding, explanation density, example support, practice difficulty,
hints, feedback depth, and misconception repair.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.domains.learner_state.domain.models import ObjectiveBand, ObjectiveLearnerState


class SectionPersonalisationPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    band: ObjectiveBand
    explanation_support: Literal["high", "medium", "low"]
    worked_example_policy: Literal["required", "optional", "omit"]
    practice_difficulty: Literal["below_target", "target", "above_target"]
    hint_policy: Literal["required", "optional", "minimal"]
    feedback_depth: Literal["full", "standard", "concise"]
    misconception_repair: bool


_BAND_BASE: dict[ObjectiveBand, dict[str, object]] = {
    "remediate": {
        "explanation_support": "high",
        "worked_example_policy": "required",
        "practice_difficulty": "below_target",
        "hint_policy": "required",
        "feedback_depth": "full",
    },
    "reinforce": {
        "explanation_support": "medium",
        "worked_example_policy": "optional",
        "practice_difficulty": "target",
        "hint_policy": "optional",
        "feedback_depth": "standard",
    },
    "extend": {
        "explanation_support": "low",
        "worked_example_policy": "omit",
        "practice_difficulty": "above_target",
        "hint_policy": "minimal",
        "feedback_depth": "concise",
    },
}


def policy_for_objective_state(state: ObjectiveLearnerState) -> SectionPersonalisationPolicy:
    """Derive the section policy from the objective band, then apply secondary
    modifiers (low confidence, high perceived difficulty, diagnosed misconception)."""
    base = dict(_BAND_BASE[state.band])
    base["band"] = state.band
    base["misconception_repair"] = state.misconception_code is not None

    # Secondary modifiers (learner-state-plan.md §7).
    if state.confidence == "low":
        base["explanation_support"] = "high"
        base["hint_policy"] = "required"
    if state.perceived_difficulty == "high":
        base["feedback_depth"] = "full"
        # high perceived difficulty should never leave practice above target
        if base["practice_difficulty"] == "above_target":
            base["practice_difficulty"] = "target"
    if state.misconception_code:
        base["misconception_repair"] = True

    return SectionPersonalisationPolicy.model_validate(base)
