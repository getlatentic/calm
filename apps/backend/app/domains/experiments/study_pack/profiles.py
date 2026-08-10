"""Condition profiles — the source of truth for what each ablation condition allows.

eval-plan §7, §9-11. Each profile declares, per condition, which lesson-plan
context is passed, whether scoped textbook evidence is retrieved and required,
whether deterministic validation/retry runs, and whether personalisation is
active. The request builder and validator read these; DSPy never decides what a
condition means.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.domain.types import ConditionCode, Hypothesis

# What a single generation unit represents under a condition.
GenerationUnit = Literal["objective", "lesson_step"]
# How widely scoped textbook evidence is attached.
EvidenceScope = Literal["none", "unit", "objective", "step"]
# How a candidate pack relates to the approved base pack.
PersonalisationMode = Literal["none", "reuse_base", "objective_indexed"]
# Deterministic post-generation checks (run outside DSPy).
ValidationCheck = Literal[
    "objective_coverage",
    "scope_compliance",
    "source_refs_present",
    "source_refs_valid",
    "objective_preservation",
    "no_invented_source_claims",
]


class ContextPolicy(BaseModel):
    """Which slices of the teacher-confirmed lesson plan reach the generator."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    generation_unit: GenerationUnit

    include_global_lesson_context: bool = True
    include_lesson_objectives: bool = True

    include_lesson_step_structure: bool = False
    include_step_title: bool = False
    include_step_content: bool = False
    include_teacher_student_activities: bool = False
    include_timing: bool = False
    # The ordered titles of the plan's steps, plus this step's position in them.
    # The Modified NERDC format sequences objectives into presentation steps, so
    # the ordering is part of what a lesson plan contributes.
    include_lesson_plan_outline: bool = False


class RetrievalPolicy(BaseModel):
    """Whether explicit scoped textbook evidence is provided and required."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    evidence_scope: EvidenceScope = "none"
    max_evidence_items_per_unit: int = 0
    require_source_refs: bool = False
    use_only_provided_sources: bool = False

    @property
    def provides_evidence(self) -> bool:
        """True when textbook-derived material may be attached to a unit.

        Consumers ask the policy instead of reading ``enabled`` alone, so a
        scope of "none" cannot be contradicted by the flag — the two together
        are the condition's answer, and adding a scope means editing this class.
        """
        return self.enabled and self.evidence_scope != "none"


class ValidationPolicy(BaseModel):
    """Deterministic checks + retry that distinguish the validated condition."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    checks: tuple[ValidationCheck, ...] = ()
    retry_on_failure: bool = False


class TeacherValidationPolicy(BaseModel):
    """Whether a teacher review/approval gate governs the pack before acceptance (C4).

    This is a human-in-the-loop gate, not an automated generation step: a condition with
    ``teacher_validation.enabled`` generates like its automated sibling (C3) and the teacher
    then approves / rejects / requests regeneration through the existing pack-review
    workflow. Recorded on the profile for provenance and so downstream surfaces can route
    the pack into the review queue.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False


class PersonalisationPolicy(BaseModel):
    """How a candidate pack adapts to a focal learner (H2 only).

    The two ``mode``-dependent decisions live on this policy so consumers never
    branch on the mode string — they ask the policy what to do, and adding a new
    mode means editing this class (the OCP fix for the audit's `mode ==` chains).
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    mode: PersonalisationMode = "none"
    preserve_base_objectives: bool = True

    @property
    def reuses_base_sections(self) -> bool:
        """True when the candidate pack reuses the base sections unchanged (no LLM call)."""
        return self.mode == "reuse_base"

    @property
    def adapts_to_learner_state(self) -> bool:
        """True when the candidate pack should be adapted to the learner's objective state."""
        return self.mode == "objective_indexed"


class ConditionProfile(BaseModel):
    """A complete, JSON-serialisable description of one ablation condition."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    hypothesis: Hypothesis
    condition_code: ConditionCode
    description: str

    context: ContextPolicy
    retrieval: RetrievalPolicy = Field(default_factory=RetrievalPolicy)
    validation: ValidationPolicy = Field(default_factory=ValidationPolicy)
    teacher_validation: TeacherValidationPolicy = Field(default_factory=TeacherValidationPolicy)
    personalisation: PersonalisationPolicy = Field(default_factory=PersonalisationPolicy)

    # When set, this condition does NOT generate its own pack: it reuses the generation
    # result of the named sibling condition (a fork) and only layers its own gate/policy
    # on top. C4 reuses C3 — the teacher-validation gate is applied to C3's actual pack,
    # not to an independent re-generation, so the C3->C4 contrast isolates the gate alone.
    reuses_generation_from: ConditionCode | None = None


_FULL_LESSON_PLAN_CONTEXT = ContextPolicy(
    generation_unit="lesson_step",
    include_global_lesson_context=True,
    include_lesson_objectives=True,
    include_lesson_step_structure=True,
    include_step_title=True,
    include_step_content=True,
    include_teacher_student_activities=True,
    include_timing=True,
    include_lesson_plan_outline=True,
)

# H2 adapts an approved base pack rather than generating from the plan, so the
# plan's organisation is not part of what a personalisation call may read.
_PERSONALISATION_CONTEXT = _FULL_LESSON_PLAN_CONTEXT.model_copy(
    update={"include_lesson_plan_outline": False}
)

_SCOPED_RETRIEVAL = RetrievalPolicy(
    enabled=True,
    evidence_scope="objective",
    max_evidence_items_per_unit=3,
    require_source_refs=True,
    use_only_provided_sources=True,
)

_FULL_VALIDATION = ValidationPolicy(
    enabled=True,
    checks=(
        "objective_coverage",
        "scope_compliance",
        "source_refs_present",
        "source_refs_valid",
    ),
    retry_on_failure=True,
)


H1_CONDITION_PROFILES: dict[ConditionCode, ConditionProfile] = {
    ConditionCode.C0: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C0,
        description="Objective-only baseline.",
        context=ContextPolicy(generation_unit="objective"),
    ),
    ConditionCode.C1: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C1,
        description="Teacher-confirmed lesson-plan condition.",
        context=_FULL_LESSON_PLAN_CONTEXT,
    ),
    ConditionCode.C2: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C2,
        description="Lesson-plan condition with explicit scoped textbook grounding.",
        context=_FULL_LESSON_PLAN_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
    ),
    ConditionCode.C3: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C3,
        description="Full constrained condition: lesson plan, grounding, validation, retry.",
        context=_FULL_LESSON_PLAN_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
        validation=_FULL_VALIDATION,
    ),
    ConditionCode.C4: ConditionProfile(
        hypothesis=Hypothesis.H1,
        condition_code=ConditionCode.C4,
        description="C3's pack put through a teacher-validation gate before final acceptance.",
        context=_FULL_LESSON_PLAN_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
        validation=_FULL_VALIDATION,
        teacher_validation=TeacherValidationPolicy(enabled=True),
        reuses_generation_from=ConditionCode.C3,
    ),
}


H2_CONDITION_PROFILES: dict[ConditionCode, ConditionProfile] = {
    ConditionCode.P0: ConditionProfile(
        hypothesis=Hypothesis.H2,
        condition_code=ConditionCode.P0,
        description="Approved base pack reused unchanged for the focal learner.",
        context=_PERSONALISATION_CONTEXT,
        personalisation=PersonalisationPolicy(mode="reuse_base"),
    ),
    ConditionCode.P1: ConditionProfile(
        hypothesis=Hypothesis.H2,
        condition_code=ConditionCode.P1,
        description="Personalised pack from approved base pack + objective-indexed state.",
        context=_PERSONALISATION_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
        validation=ValidationPolicy(
            enabled=True,
            checks=(
                "objective_preservation",
                "source_refs_valid",
                "no_invented_source_claims",
            ),
            retry_on_failure=True,
        ),
        personalisation=PersonalisationPolicy(
            mode="objective_indexed",
            preserve_base_objectives=True,
        ),
    ),
}


def _registry_for(hypothesis: Hypothesis) -> dict[ConditionCode, ConditionProfile]:
    return H1_CONDITION_PROFILES if hypothesis == Hypothesis.H1 else H2_CONDITION_PROFILES


def condition_codes(hypothesis: Hypothesis) -> tuple[ConditionCode, ...]:
    """Return the canonical, ordered condition codes for a hypothesis.

    Derived from the profile registry — the single source of truth. Adding or removing a
    condition is done by editing the registry (plus the ``ConditionCode`` enum and the
    frontend code list); every consumer that derives from this picks it up automatically,
    so condition counts, sort orders, statistics and study-design defaults never hardcode
    the set.
    """
    return tuple(_registry_for(hypothesis))


def h1_main_condition_codes() -> tuple[ConditionCode, ...]:
    """H1 conditions in the MAIN comparison: C0–C3.

    Excludes teacher-validation-gated conditions (C4), which are separate
    teacher-governance evidence, not part of the H1 rater comparison (June-5
    settled design). Derived from the registry's ``teacher_validation`` flag, so
    it tracks the gate automatically — H1 scale, packet export, and statistics
    all use this set; generation still runs the full ``condition_codes(H1)``.
    """
    registry = _registry_for(Hypothesis.H1)
    return tuple(
        code
        for code in condition_codes(Hypothesis.H1)
        if not registry[code].teacher_validation.enabled
    )


def profile_for(hypothesis: Hypothesis, condition_code: ConditionCode) -> ConditionProfile:
    """Look up the condition profile for a hypothesis + condition code."""
    profile = _registry_for(hypothesis).get(condition_code)
    if profile is None:
        raise KeyError(f"no condition profile for {hypothesis.value}/{condition_code.value}")
    return profile
