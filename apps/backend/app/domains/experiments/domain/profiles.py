"""Executable condition profiles (docs/version-june-2026/eval-plan-june-2026.md §9-§11).

A ConditionProfile is the single source of truth for what each experimental
condition is *allowed* to use. The conditions C0->C1->C2->C3 (H1 ablation) and
P0/P1 (H2 personalisation) are real executable differences driven by these
policies — not prompt labels. The profile serialises to JSON so every condition
run can persist its exact condition_profile_json for reproducibility (§23).

The policies are consumed by the request/plan builder: ContextPolicy decides
which lesson-plan context survives into generation, RetrievalPolicy decides
whether scoped textbook evidence + source refs are required, ValidationPolicy
decides whether deterministic checks + retry run, and PersonalisationPolicy
decides P0 (reuse base) vs P1 (objective-indexed LLM personalisation).
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.domain.types import ConditionCode, Hypothesis

GenerationUnit = Literal["objective", "lesson_step"]
EvidenceScope = Literal["none", "unit", "objective", "step"]
PersonalisationMode = Literal["none", "reuse_base", "objective_indexed"]
ValidationCheck = Literal[
    "objective_coverage",
    "scope_compliance",
    "source_refs_present",
    "source_refs_valid",
    "objective_preservation",
]


class ContextPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    generation_unit: GenerationUnit
    include_global_lesson_context: bool = True
    include_lesson_objectives: bool = True
    include_lesson_step_structure: bool = False
    include_step_title: bool = False
    include_step_content: bool = False
    include_teacher_student_activities: bool = False
    include_assessment_points: bool = False
    include_materials: bool = False
    include_timing: bool = False


class RetrievalPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    evidence_scope: EvidenceScope = "none"
    max_evidence_items_per_unit: int = 0
    require_source_refs: bool = False
    use_only_provided_sources: bool = False
    restrict_to_approved_scope: bool = True


class ValidationPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    checks: tuple[ValidationCheck, ...] = ()
    retry_on_failure: bool = False
    max_retries: int = 0


class PersonalisationPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    mode: PersonalisationMode = "none"
    use_objective_indexed_state: bool = False
    preserve_base_objectives: bool = True
    allow_section_dropping: bool = False


class ConditionProfile(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    hypothesis: Hypothesis
    condition_code: ConditionCode
    description: str

    context: ContextPolicy
    retrieval: RetrievalPolicy = Field(default_factory=RetrievalPolicy)
    validation: ValidationPolicy = Field(default_factory=ValidationPolicy)
    personalisation: PersonalisationPolicy = Field(default_factory=PersonalisationPolicy)

    def to_json(self) -> dict:
        """Serialise for condition_profile_json persistence (reproducibility §23)."""
        return self.model_dump(mode="json")


_FULL_LESSON_CONTEXT = ContextPolicy(
    generation_unit="lesson_step",
    include_global_lesson_context=True,
    include_lesson_objectives=True,
    include_lesson_step_structure=True,
    include_step_title=True,
    include_step_content=True,
    include_teacher_student_activities=True,
    include_assessment_points=True,
    include_materials=True,
    include_timing=True,
)

_OBJECTIVE_ONLY_CONTEXT = ContextPolicy(
    generation_unit="objective",
    include_global_lesson_context=True,
    include_lesson_objectives=True,
)

_SCOPED_RETRIEVAL = RetrievalPolicy(
    enabled=True,
    evidence_scope="objective",
    max_evidence_items_per_unit=3,
    require_source_refs=True,
    use_only_provided_sources=True,
    restrict_to_approved_scope=True,
)


H1_CONDITION_PROFILES_BY_CODE: dict[ConditionCode, ConditionProfile] = {
    ConditionCode.C0: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C0,
        description="Objective-only baseline.",
        context=_OBJECTIVE_ONLY_CONTEXT,
    ),
    ConditionCode.C1: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C1,
        description="Teacher-confirmed lesson-plan condition.",
        context=_FULL_LESSON_CONTEXT,
    ),
    ConditionCode.C2: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C2,
        description="Lesson plan with explicit scoped textbook grounding.",
        context=_FULL_LESSON_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
    ),
    ConditionCode.C3: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C3,
        description="Full constrained condition: lesson plan + grounding + validation + retry.",
        context=_FULL_LESSON_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
        validation=ValidationPolicy(
            enabled=True,
            checks=(
                "objective_coverage",
                "scope_compliance",
                "source_refs_present",
                "source_refs_valid",
            ),
            retry_on_failure=True,
            max_retries=1,
        ),
    ),
}

H2_CONDITION_PROFILES_BY_CODE: dict[ConditionCode, ConditionProfile] = {
    ConditionCode.P0: ConditionProfile(
        hypothesis=Hypothesis.H2,
        condition_code=ConditionCode.P0,
        description="Approved base pack reused unchanged for the focal learner.",
        context=_FULL_LESSON_CONTEXT,
        personalisation=PersonalisationPolicy(
            mode="reuse_base",
            use_objective_indexed_state=False,
            preserve_base_objectives=True,
            allow_section_dropping=False,
        ),
    ),
    ConditionCode.P1: ConditionProfile(
        hypothesis=Hypothesis.H2,
        condition_code=ConditionCode.P1,
        description="Personalised pack from approved base pack + objective-indexed learner state.",
        context=_FULL_LESSON_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
        validation=ValidationPolicy(
            enabled=True,
            checks=("objective_preservation", "source_refs_valid"),
            retry_on_failure=True,
            max_retries=1,
        ),
        personalisation=PersonalisationPolicy(
            mode="objective_indexed",
            use_objective_indexed_state=True,
            preserve_base_objectives=True,
            allow_section_dropping=False,
        ),
    ),
}

# Ordered tuples preserved for existing callers that iterate the ablation in order.
H1_CONDITION_PROFILES: tuple[ConditionProfile, ...] = (
    H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C0],
    H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C1],
    H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C2],
    H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C3],
)

H2_CONDITION_PROFILES: tuple[ConditionProfile, ...] = (
    H2_CONDITION_PROFILES_BY_CODE[ConditionCode.P0],
    H2_CONDITION_PROFILES_BY_CODE[ConditionCode.P1],
)


def profile_for(condition_code: ConditionCode) -> ConditionProfile:
    """Return the canonical profile for a condition code (H1 or H2)."""
    if condition_code in H1_CONDITION_PROFILES_BY_CODE:
        return H1_CONDITION_PROFILES_BY_CODE[condition_code]
    return H2_CONDITION_PROFILES_BY_CODE[condition_code]
