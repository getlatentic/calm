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
# Post-generation checks (run outside DSPy). The first group is deterministic —
# id sets and field presence. The second reads the generated prose, and needs an
# LM to do it.
ValidationCheck = Literal[
    "objective_coverage",
    "scope_compliance",
    "source_refs_present",
    "source_refs_valid",
    "objective_preservation",
    "content_grounding",
    "internal_consistency",
    "learner_facing_register",
    "practice_is_checkable",
]

# Which component answers each check. A profile lists both kinds in one tuple, so the
# two consumers each need to know which names are theirs — without that, the validator
# reads its own tuple as "the checks", drops the rest with a bare `if check in dispatch`,
# and a name with no implementation anywhere is indistinguishable from one the critic
# owns. Splitting them makes the missing case nameable and testable.
STRUCTURAL_CHECKS: tuple[ValidationCheck, ...] = (
    "objective_coverage",
    "scope_compliance",
    "source_refs_present",
    "source_refs_valid",
    "objective_preservation",
    "practice_is_checkable",
)
PROSE_CHECKS: tuple[ValidationCheck, ...] = (
    "content_grounding",
    "internal_consistency",
    "learner_facing_register",
)


class ContextPolicy(BaseModel):
    """Which slices of the teacher-confirmed lesson plan reach the generator.

    Per-step timing is deliberately not a field here. Her plans give one
    Duration line for the lesson and allocate nothing to individual steps; the
    10/10/10 and 20/20 splits were the derivation's, and a synthetic
    "estimated_minutes: 7" beside "give those functions the room the lesson gave
    them" reads as an instruction to be brief, which C0 never receives. The
    lesson figure is no use either — 40 minutes on all six lessons, so it
    discriminates nothing. A flag no profile can turn on is a knob that reads as
    a manipulation and is none; the sentinels that would DETECT per-step minutes
    stay in the leak map.
    """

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

    # The lesson-plan design fields, enumerated in C1-DEFINITION.md. Each names a place
    # in the teacher's own document; a lesson whose plan has no such place carries none.
    include_entry_behaviour: bool = False
    include_lesson_sequence: bool = False
    include_instructional_events: bool = False
    include_student_tasks: bool = False


class RetrievalPolicy(BaseModel):
    """Whether explicit scoped textbook evidence is provided and required."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    evidence_scope: EvidenceScope = "none"
    max_evidence_items_per_unit: int = 0
    require_source_refs: bool = False
    use_only_provided_sources: bool = False
    restrict_to_approved_scope: bool = True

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
    max_retries: int = 0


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
    allowed_actions: tuple[str, ...] = ("approve", "reject", "request_regeneration")
    allow_manual_edits: bool = False
    require_decision_reason: bool = True


class PersonalisationPolicy(BaseModel):
    """How a candidate pack adapts to a focal learner (H2 only).

    The two ``mode``-dependent decisions live on this policy so consumers never
    branch on the mode string — they ask the policy what to do, and adding a new
    mode means editing this class (the OCP fix for the audit's `mode ==` chains).
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    mode: PersonalisationMode = "none"
    use_objective_indexed_state: bool = False
    preserve_base_objectives: bool = True
    allow_section_dropping: bool = False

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
    # ``instructional_type`` is derived from ``blocks``, and on a field plan those are a
    # parse of her NOTE — so it is note evidence inside the no-note condition. It is also
    # a lossy one: it collapses the SET of block types to one of three words, and on
    # `t3-w05`'s volume step the parse read her four worked examples as explanations and
    # produced "explain_only" beside instructional_events ["present_content",
    # "provide_learning_guidance"] — the two fields contradicting each other in the same
    # prompt. ``instructional_events`` says the same thing from her Presentation column,
    # ordered and in her own terms, so this is superseded rather than merely dropped.
    include_lesson_step_structure=False,
    # She writes a BARE step label — "STEP 1:", "Step II" — and runs the narration on the
    # same line. Verified against the page images for t2-w09, t3-w06 and t3-w09; the one
    # descriptor she wrote anywhere is t3-w09's "Meaning of statistics". Every other title
    # in the transcripts is the transcriber's summary, and each paraphrases the step's
    # OBJECTIVE, which the unit already carries verbatim in ``objective_text``. So the
    # field adds no plan evidence and its content has no source in her document.
    include_step_title=False,
    # A step's ``content`` is its activities as one unsplit paragraph, so sending it
    # alongside the structured activities says everything twice. On four of the fourteen
    # core steps it says something worse: `t3-w06`'s carries the full construction
    # procedure and `t2-w09`'s the bracket sign rule — her NOTE, misfiled. That reaches
    # C1, which is defined as plan structure WITHOUT the note, and `t3-w06` is the one
    # lesson where C1 outscored C2. The same text is also in ``blocks``, so C2/C3 keep it
    # as evidence and only C1 loses what it should never have had.
    include_step_content=False,
    # Activities are who-did-what in the room — "teacher solves some questions on the
    # board", "student copy worked examples into their notes". The artefact spec forbids
    # writing about the lesson as an event, so this is a block of text the model is told
    # to ignore, on 9 of the 14 core steps. What it encodes pedagogically — explain, then
    # example, then practice — is already in ``instructional_type``, cleanly and in a form
    # the pack may act on. t3-w05 is the one lesson with no activities on any step and the
    # one lesson where C1 did not score below C0.
    include_teacher_student_activities=False,
    include_assessment_points=True,
    # Lesson-level in every plan she writes — one list for the whole lesson, never per
    # step — so it travels on the lesson context. Copied onto each unit it read as
    # step-scoped evidence, and t3-w05's volume section was handed "shapes of cylinders
    # and spheres".
    include_materials=True,
    # Her Previous knowledge line. Gagné's third event is what a plan is FOR, and it
    # reached nothing until now — the intro step that would rehearse it is filtered out
    # of the generation units, so prior knowledge has to travel on the lesson context.
    include_entry_behaviour=True,
    # Every unit is a separate concurrent LM call, so without the plan's own ordering the
    # unit teaching volume cannot know the unit teaching properties ran before it. Carried
    # by ``current_step`` against the ORDERED objective list, which the core steps match
    # one-for-one on all six lessons — a separate sequence object restated it.
    include_lesson_sequence=True,
    # Her Presentation narration, Gagné-coded. The prose itself never travels: the
    # artefact spec forbids writing about the lesson as an event, and the code is the
    # part a self-study pack can act on.
    include_instructional_events=True,
    # Her in-step Student Activity questions. A learner-directed task written into a
    # lesson-plan activity field is plan evidence; the mathematics answering it is not.
    include_student_tasks=True,
)

_SCOPED_RETRIEVAL = RetrievalPolicy(
    enabled=True,
    evidence_scope="objective",
    max_evidence_items_per_unit=3,
    require_source_refs=True,
    use_only_provided_sources=True,
    restrict_to_approved_scope=True,
)

_FULL_VALIDATION = ValidationPolicy(
    enabled=True,
    checks=(
        "objective_coverage",
        "scope_compliance",
        "source_refs_present",
        "source_refs_valid",
        "practice_is_checkable",
        "content_grounding",
        "internal_consistency",
        "learner_facing_register",
    ),
    retry_on_failure=True,
    max_retries=2,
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
        description=(
            "Full constrained condition: lesson plan, grounding, then automated "
            "validation — structural checks plus an LLM critic that reads the pack "
            "against what the teacher taught — and repair of what either one flags."
        ),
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
        context=_FULL_LESSON_PLAN_CONTEXT,
        personalisation=PersonalisationPolicy(mode="reuse_base"),
    ),
    ConditionCode.P1: ConditionProfile(
        hypothesis=Hypothesis.H2,
        condition_code=ConditionCode.P1,
        description="Personalised pack from approved base pack + objective-indexed state.",
        context=_FULL_LESSON_PLAN_CONTEXT,
        retrieval=_SCOPED_RETRIEVAL,
        validation=ValidationPolicy(
            enabled=True,
            checks=(
                "objective_preservation",
                "source_refs_valid",
                "learner_facing_register",
            ),
            retry_on_failure=True,
            max_retries=1,
        ),
        personalisation=PersonalisationPolicy(
            mode="objective_indexed",
            use_objective_indexed_state=True,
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
