"""Clean, condition-filtered request/output contracts for conditioned generation.

eval-plan §12-15. The DSPy module never sees raw DB objects — only a
``StudyPackGenerationRequest`` whose contents were filtered by the condition
profile. The output is a structured ``StudyPackSectionOutput`` carrying the
objective and source metadata the validator needs.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.study_pack.profiles import PersonalisationMode

BlockType = Literal["explanation", "worked_example", "practice", "reflection", "visual"]
LearnerStatus = Literal["remediate", "reinforce", "extend"]
SignalLevel = Literal["low", "medium", "high"]


class StudyPackBlock(BaseModel):
    """One learner-facing block within a generated section."""

    model_config = ConfigDict(extra="forbid")

    block_id: str
    block_type: BlockType
    text: str = ""
    lesson_objective_id: str
    source_refs: list[str] = Field(default_factory=list)
    # Visual (figure) blocks — carried from the lesson plan's grounded figures.
    # Present only in textbook-grounded conditions (C2/C3/P1); empty text.
    variant: Literal["image"] | None = None
    url: str | None = None
    caption: str | None = None
    source_record_id: str | None = None


class StudyPackSectionOutput(BaseModel):
    """A generated (or personalised) study-pack section for one objective."""

    model_config = ConfigDict(extra="forbid")

    section_id: str
    title: str
    lesson_objective_id: str
    blocks: list[StudyPackBlock]
    source_refs: list[str] = Field(default_factory=list)


class SourceEvidenceItem(BaseModel):
    """Approved textbook evidence passed in for retrieval-grounded conditions."""

    model_config = ConfigDict(extra="forbid")

    source_ref: str
    excerpt: str
    title: str | None = None
    section_ref: str | None = None
    lesson_objective_id: str | None = None
    curriculum_objective_id: str | None = None


class ObjectiveLearnerState(BaseModel):
    """Objective-indexed learner state card for one objective (H2/P1)."""

    model_config = ConfigDict(extra="forbid")

    lesson_objective_id: str
    status: LearnerStatus
    mastery_score: float | None = None
    confidence: SignalLevel | None = None
    difficulty: SignalLevel | None = None
    misconceptions: list[str] = Field(default_factory=list)
    evidence_refs: list[str] = Field(default_factory=list)


class LessonContextForGeneration(BaseModel):
    """Global lesson context shared by every unit in a request."""

    model_config = ConfigDict(extra="forbid")

    subject: str
    grade_level: str
    topic: str
    subtopic: str | None = None
    term: str | None = None
    week: int | None = None
    curriculum_scope: str | None = None
    lesson_objectives: list[str]


class GenerationPolicyContext(BaseModel):
    """The condition-derived rules the generator must follow, in-band."""

    model_config = ConfigDict(extra="forbid")

    hypothesis: Hypothesis
    condition_code: ConditionCode

    require_source_refs: bool
    use_only_provided_sources: bool
    preserve_lesson_objective: bool
    personalisation_mode: PersonalisationMode

    instruction_summary: str


class StudyPackGenerationUnit(BaseModel):
    """The unit that varies by condition: an objective (C0) or a lesson step (C1-C3)."""

    model_config = ConfigDict(extra="forbid")

    unit_id: str

    lesson_objective_id: str
    objective_text: str

    source_step_id: str | None = None
    step_title: str | None = None
    step_content: str | None = None
    instructional_type: str | None = None
    estimated_minutes: int | None = None

    teacher_activities: list[str] = Field(default_factory=list)
    student_activities: list[str] = Field(default_factory=list)
    assessment_points: list[str] = Field(default_factory=list)
    materials: list[str] = Field(default_factory=list)

    source_evidence: list[SourceEvidenceItem] = Field(default_factory=list)
    # Grounded figures carried from the lesson-plan step (textbook-grounded conditions only).
    source_figures: list[StudyPackBlock] = Field(default_factory=list)
    objective_learner_state: ObjectiveLearnerState | None = None


class StudyPackGenerationRequest(BaseModel):
    """Everything the conditioned generator/personaliser needs, and nothing more."""

    model_config = ConfigDict(extra="forbid")

    experiment_id: str
    lesson_id: str
    profile: "ConditionProfile"

    policy: GenerationPolicyContext
    lesson_context: LessonContextForGeneration
    units: list[StudyPackGenerationUnit]

    base_pack_id: str | None = None
    focal_learner_id: str | None = None


# Resolve the forward reference to the rich profile model.
from app.domains.experiments.study_pack.profiles import ConditionProfile  # noqa: E402

StudyPackGenerationRequest.model_rebuild()
