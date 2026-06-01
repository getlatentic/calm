"""Section-level personalisation policy (docs/learner-state-plan.md §7).

The policy is the explicit, defensible contract that turns an objective-indexed
learner state into allowed section adaptations. It is derived deterministically
from the learner's band, then adjusted by secondary modifiers (confidence,
perceived difficulty, diagnosed misconception). The DSPy personaliser (P1) is
handed this policy so adaptation stays inside an auditable boundary; it never
decides band semantics itself.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.domains.learner_state.domain.models import ObjectiveLearnerState

ExplanationSupport = Literal["high", "medium", "low"]
WorkedExamplePolicy = Literal["required", "optional", "omit"]
PracticeDifficulty = Literal["below_target", "target", "above_target"]
HintPolicy = Literal["required", "optional", "minimal"]
FeedbackDepth = Literal["full", "standard", "concise"]


class SectionPersonalisationPolicy(BaseModel):
    """Allowed section adaptations for one objective band (+ modifiers)."""

    model_config = ConfigDict(extra="forbid")

    band: Literal["remediate", "reinforce", "extend"]
    explanation_support: ExplanationSupport
    worked_example_policy: WorkedExamplePolicy
    practice_difficulty: PracticeDifficulty
    hint_policy: HintPolicy
    feedback_depth: FeedbackDepth
    misconception_repair: bool


_BAND_BASE_POLICY: dict[str, dict[str, object]] = {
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


def policy_for_objective_state(
    state: ObjectiveLearnerState,
) -> SectionPersonalisationPolicy:
    """Derive a section policy from the objective state band, then apply modifiers.

    Secondary modifiers (docs §7): low confidence raises explanation support and
    forces hints; high perceived difficulty deepens feedback; a diagnosed
    misconception enables targeted repair. Modifiers only ever increase support —
    they never reduce it below the band baseline.
    """
    base = dict(_BAND_BASE_POLICY[state.band])
    policy = SectionPersonalisationPolicy(
        band=state.band,
        explanation_support=base["explanation_support"],  # type: ignore[arg-type]
        worked_example_policy=base["worked_example_policy"],  # type: ignore[arg-type]
        practice_difficulty=base["practice_difficulty"],  # type: ignore[arg-type]
        hint_policy=base["hint_policy"],  # type: ignore[arg-type]
        feedback_depth=base["feedback_depth"],  # type: ignore[arg-type]
        misconception_repair=state.misconception_code is not None,
    )

    if state.confidence == "low":
        policy.explanation_support = "high"
        policy.hint_policy = "required"

    if state.perceived_difficulty == "high":
        policy.feedback_depth = "full"

    if state.misconception_code:
        policy.misconception_repair = True

    return policy
