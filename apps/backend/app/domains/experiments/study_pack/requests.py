"""Clean, condition-filtered request/output contracts for conditioned generation.

eval-plan §12-15. The DSPy module never sees raw DB objects — only a
``StudyPackGenerationRequest`` whose contents were filtered by the condition
profile. The output is a structured ``StudyPackSectionOutput`` carrying the
objective and source metadata the validator needs.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

BlockType = Literal["explanation", "worked_example", "practice", "reflection", "visual"]
LearnerStatus = Literal["remediate", "reinforce", "extend"]
SignalLevel = Literal["low", "medium", "high"]


class StudyPackBlock(BaseModel):
    """One learner-facing block within a generated section."""

    model_config = ConfigDict(extra="forbid")

    block_id: str
    block_type: BlockType = Field(
        description=(
            "Do not author 'visual' blocks — figure blocks are attached "
            "automatically from the lesson plan and any you write are discarded."
        )
    )
    text: str = ""
    lesson_objective_id: str
    source_refs: list[str] = Field(default_factory=list)
    # Visual (figure) blocks — carried from the lesson plan's grounded figures.
    # Present only in textbook-grounded conditions; empty text. This is an
    # OUTPUT model too, so Field descriptions here DO render (output JSON schema).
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


# Boundary translation: the canonical assessment vocabulary (stem /
# chosen_option / misconception_code) stays in the domain models; these field
# names are chosen for the LM.
class AnswerEvidenceItem(BaseModel):
    """One diagnostic question the learner got wrong, with the chosen distractor."""

    model_config = ConfigDict(extra="forbid")

    question: str
    options: dict[str, str] = Field(default_factory=dict)
    correct_option: str = ""
    student_choice: str = ""
    chosen_option_misconception: str | None = Field(
        default=None,
        description="The misconception the chosen distractor was authored to reveal.",
    )


# Shape chosen by the prompt-evidence experiment (experiments/p1_evidence_prompt):
# raw answer evidence beat the distilled label card decisively on remediation.
#
# Field names ARE prompt text (they serialize with the values). Pydantic Field
# descriptions on this INPUT model are NOT — verified by rendering the real
# ChatAdapter prompt — so every semantic (band meanings, 1-5 scale anchors,
# small-denominator caveat) lives in the personalise signature docstring, the
# one channel that provably reaches the model.
class ObjectiveLearnerState(BaseModel):
    """One objective's learner state as the personalisation model receives it.

    Survey values are rendered as SELF-DESCRIBING phrases ("a little sure
    (2/5)") rather than bare numbers: three differently-scaled "scores" with
    opposite polarities in one object invite misreading, and a phrase carries
    its own anchor wherever the model reads it. The mapper owns the rendering.
    """

    model_config = ConfigDict(extra="forbid")

    lesson_objective_id: str
    # remediate / reinforce / extend — what each band prescribes is spelled out
    # in the signature docstring.
    mastery_band: LearnerStatus
    # e.g. "1 of 2 diagnostic questions correct" — counts over a bare fraction,
    # so thin evidence reads as thin.
    mastery: str | None = None
    # The learner's own survey answers, e.g. "a little sure (2/5)",
    # "very difficult (5/5)".
    confidence: str | None = None
    perceived_difficulty: str | None = None
    misconception: str | None = None
    evidence_items: list[AnswerEvidenceItem] = Field(default_factory=list)


class SessionSignals(BaseModel):
    """Session-level survey answers, asked once for the whole lesson (tone/depth).

    Same self-describing rendering as the per-objective survey answers,
    e.g. "very interested (5/5)", "confused (2/5)".
    """

    model_config = ConfigDict(extra="forbid")

    interest: str | None = None
    end_of_lesson_feeling: str | None = None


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
    # The plan's steps in order, titles only — what surrounds the step being
    # written. Empty for conditions that do not receive the plan's organisation.
    lesson_plan_outline: list[str] = Field(default_factory=list)


class GenerationPolicyContext(BaseModel):
    """The condition-derived rules the generator must follow, in-band.

    LM-facing: this model serializes INTO the prompt, so it carries only rules
    the model can act on — no study bookkeeping. Which hypothesis/condition a
    run belongs to lives on the request's ``profile`` and the persisted
    condition-run row, never in the prompt (H2/P1/C0… are internal labels the
    LM cannot interpret).
    """

    model_config = ConfigDict(extra="forbid")

    require_source_refs: bool
    use_only_provided_sources: bool
    preserve_lesson_objective: bool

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
    # This step's place in lesson_plan_outline, 1-based.
    step_position: int | None = None
    step_count: int | None = None

    teacher_activities: list[str] = Field(default_factory=list)
    student_activities: list[str] = Field(default_factory=list)

    source_evidence: list[SourceEvidenceItem] = Field(default_factory=list)
    # Grounded figures carried from the lesson-plan step (textbook-grounded conditions only).
    source_figures: list[StudyPackBlock] = Field(default_factory=list)
    objective_learner_state: ObjectiveLearnerState | None = None


class StudyPackGenerationRequest(BaseModel):
    """Everything the conditioned generator/personaliser needs, and nothing more."""

    model_config = ConfigDict(extra="forbid")

    experiment_id: str
    lesson_id: str
    profile: ConditionProfile

    policy: GenerationPolicyContext
    lesson_context: LessonContextForGeneration
    units: list[StudyPackGenerationUnit]

    base_pack_id: str | None = None
    focal_learner_id: str | None = None
    # Focal learner's session-level survey (H2/P1 only; tone/depth modifiers).
    session_signals: SessionSignals | None = None


# Resolve the forward reference to the rich profile model.
from app.domains.experiments.study_pack.profiles import ConditionProfile  # noqa: E402

StudyPackGenerationRequest.model_rebuild()
