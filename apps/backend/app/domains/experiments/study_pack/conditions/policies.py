"""Immutable policies that define what one study condition permits."""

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
    "content_grounding",
    "internal_consistency",
    "learner_facing_register",
    "practice_is_checkable",
]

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
    """Which slices of the teacher-confirmed lesson plan reach the generator."""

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
        """Return whether textbook-derived evidence may be attached to a unit."""
        return self.enabled and self.evidence_scope != "none"


class ValidationPolicy(BaseModel):
    """Checks and retry controls that distinguish a validated condition."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    checks: tuple[ValidationCheck, ...] = ()
    retry_on_failure: bool = False
    max_retries: int = 0


class GenerationExecutionPolicy(BaseModel):
    """Persisted generation controls that must never enter a model prompt."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    max_patchable_findings: int = Field(default=3, ge=0)
    agent_max_iterations: int = Field(default=8, ge=1)


class TeacherValidationPolicy(BaseModel):
    """Whether human review governs acceptance of the generated pack."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    enabled: bool = False
    allowed_actions: tuple[str, ...] = ("approve", "reject", "request_regeneration")
    allow_manual_edits: bool = False
    require_decision_reason: bool = True


class PersonalisationPolicy(BaseModel):
    """How a candidate pack adapts to a focal learner."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    mode: PersonalisationMode = "none"
    use_objective_indexed_state: bool = False
    preserve_base_objectives: bool = True
    allow_section_dropping: bool = False

    @property
    def reuses_base_sections(self) -> bool:
        """Return whether the candidate reuses the approved base unchanged."""
        return self.mode == "reuse_base"

    @property
    def adapts_to_learner_state(self) -> bool:
        """Return whether the candidate uses objective-indexed learner state."""
        return self.mode == "objective_indexed"


class ConditionProfile(BaseModel):
    """Complete, serialisable definition of one experimental condition."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    hypothesis: Hypothesis
    condition_code: ConditionCode
    description: str
    context: ContextPolicy
    retrieval: RetrievalPolicy = Field(default_factory=RetrievalPolicy)
    validation: ValidationPolicy = Field(default_factory=ValidationPolicy)
    teacher_validation: TeacherValidationPolicy = Field(default_factory=TeacherValidationPolicy)
    personalisation: PersonalisationPolicy = Field(default_factory=PersonalisationPolicy)
    execution: GenerationExecutionPolicy = Field(default_factory=GenerationExecutionPolicy)
    reuses_generation_from: ConditionCode | None = None
