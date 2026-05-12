from __future__ import annotations

from dataclasses import dataclass

from app.domains.experiments.domain.types import ConditionCode, Hypothesis


@dataclass(frozen=True)
class ConditionProfile:
    hypothesis: Hypothesis
    condition_code: ConditionCode
    description: str


H1_CONDITION_PROFILES: tuple[ConditionProfile, ...] = (
    ConditionProfile(
        hypothesis=Hypothesis("H1"),
        condition_code=ConditionCode("C0"),
        description="Objective-only baseline",
    ),
    ConditionProfile(
        hypothesis=Hypothesis("H1"),
        condition_code=ConditionCode("C1"),
        description="Structured lesson-plan context",
    ),
    ConditionProfile(
        hypothesis=Hypothesis("H1"),
        condition_code=ConditionCode("C2"),
        description="Scoped retrieval grounding",
    ),
    ConditionProfile(
        hypothesis=Hypothesis("H1"),
        condition_code=ConditionCode("C3"),
        description="Structural enforcement and validation",
    ),
)

H2_CONDITION_PROFILES: tuple[ConditionProfile, ...] = (
    ConditionProfile(
        hypothesis=Hypothesis("H2"),
        condition_code=ConditionCode("P0"),
        description="Approved base pack reused unchanged",
    ),
    ConditionProfile(
        hypothesis=Hypothesis("H2"),
        condition_code=ConditionCode("P1"),
        description="Learner-level generation from learner state",
    ),
)
