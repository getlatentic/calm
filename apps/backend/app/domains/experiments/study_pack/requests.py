"""Clean, condition-filtered request/output contracts for conditioned generation.

eval-plan §12-15. The DSPy module never sees raw DB objects — only a
``StudyPackGenerationRequest`` whose contents were filtered by the condition
profile. The output is a structured ``StudyPackSectionOutput`` carrying the
objective and source metadata the validator needs.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# The instructional stream of a section. "practice" is absent: learner activity is
# a PracticeItem, so a question and the answer it is checked against are separate
# fields rather than one paragraph of prose. "reflection" is absent: it is an
# integration strategy, not a component beside instruction. See ARTEFACT-DEFINITION.md.
BlockType = Literal["explanation", "worked_example", "visual"]
# What a model may author. "visual" is absent: figure blocks are attached from the
# lesson plan after generation, and any the model writes are discarded.
AuthoredBlockType = Literal["explanation", "worked_example"]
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
    # Visual (figure) blocks — carried from the lesson plan's grounded figures
    # (image-by-url) or lifted from the teacher's note (drawing-as-TikZ-source).
    # Present only in source-grounded conditions; empty text. This is an
    # OUTPUT model too, so Field descriptions here DO render (output JSON schema).
    variant: Literal["image", "diagram_tikz"] | None = None
    url: str | None = None
    caption: str | None = None
    # The note's own label ("fig-10") and drawing source for diagram_tikz figures.
    figure_ref: str | None = None
    source_tikz: str | None = None
    source_record_id: str | None = None


class PracticeItem(BaseModel):
    """One thing the learner does, and what they check it against.

    Question and answer are separate fields because the worksheet is used with no
    teacher to hand: the answer belongs after the activities, not beside them. While
    that was a sentence in the brief rather than a shape in the schema, the model put
    the answer directly under its own question in 9 of 12 lesson/condition cells
    (issue #163). A renderer can place a paired item; it cannot unpick a paragraph.

    This is response-checking support, not feedback. It says what the answer is, not
    what the learner did wrong — only P1 ever sees a learner's actual response.
    """

    model_config = ConfigDict(extra="forbid")

    item_id: str = ""
    prompt: str = Field(description="The question, as the learner reads it.")
    answer: str = Field(description="What the learner checks against, after attempting.")
    worked_solution: str | None = Field(
        default=None,
        description="The steps to the answer, where the answer alone will not do.",
    )


class StudyPackSectionOutput(BaseModel):
    """A generated (or personalised) study-pack section for one objective.

    ``blocks`` is the instructional stream — support, worked examples, and the figures
    attached from the lesson plan. ``practice`` is the learner activity, held apart so
    the answers can be placed after it.
    """

    model_config = ConfigDict(extra="forbid")

    section_id: str
    title: str
    lesson_objective_id: str
    blocks: list[StudyPackBlock]
    practice: list[PracticeItem] = Field(default_factory=list)
    source_refs: list[str] = Field(default_factory=list)


class DraftBlock(BaseModel):
    """One block as the MODEL writes it: what it is, and the prose. Nothing else.

    No ids, no figure plumbing, no citation. Each unit carries exactly one note,
    so "which source" has one answer on every block — asking for it bought
    nothing and put record keys in the artefact, twelve to a run. Identity,
    figures and provenance are all attached from the unit afterwards.
    """

    model_config = ConfigDict(extra="forbid")

    block_type: AuthoredBlockType = Field(description="What this block is for the reader.")
    text: str = Field(description="The block, written for the reader.")


class DraftPractice(BaseModel):
    """One practice item as the MODEL writes it — the item, never its id.

    ``PracticeItem`` carries an ``item_id`` for the renderer to address; asking
    the model for one puts a record key in its output for us to overwrite.
    """

    model_config = ConfigDict(extra="forbid")

    prompt: str = Field(description="The question, as the learner reads it.")
    answer: str = Field(description="What the learner checks against, after attempting.")
    worked_solution: str | None = Field(
        default=None,
        description="The steps to the answer, where the answer alone will not do.",
    )


class DraftSection(BaseModel):
    """A section as the MODEL writes it: one learning objective's worth of worksheet.

    The three parts are the instructional structure — support, worked example, practice
    — not a component taxonomy claimed from the literature. See ARTEFACT-DEFINITION.md.
    """

    model_config = ConfigDict(extra="forbid")

    title: str = Field(description="The reader-facing section title.")
    instructional_support: str = Field(
        description=(
            "The principle, relationship, rule or representation the learner needs to "
            "review this objective. Concise and relational — not a summary of the topic."
        )
    )
    worked_examples: list[DraftBlock] = Field(
        description=(
            "One or more worked or modelled examples: the problem, then its solution "
            "worked through, demonstrating the knowledge or procedure being taught."
        )
    )
    practice: list[DraftPractice] = Field(
        description="What the learner does, each with the answer they check against."
    )


class RevisedSection(BaseModel):
    """A section as the MODEL reworks it: the same worksheet, without the record.

    The counterpart to ``DraftSection`` for the two passes handed a finished
    section — repair and personalisation — under the same rule: no ids, so the
    model cannot get them wrong and nothing downstream needs it to echo them.

    Where ``DraftSection`` prescribes the shape of a section being written from
    nothing (support, then worked examples), this mirrors the blocks of the
    section given. A pass that rewrites an approved section must be able to
    return its structure; collapsing it here would make P1's output differ from
    P0's in shape, which is a difference a rater can see.
    """

    model_config = ConfigDict(extra="forbid")

    title: str = Field(description="The reader-facing section title.")
    blocks: list[DraftBlock] = Field(
        description="The instructional blocks, in the order the reader meets them."
    )
    practice: list[DraftPractice] = Field(
        default_factory=list,
        description="What the learner does, each with the answer they check against.",
    )


class ArtefactSpec(BaseModel):
    """What is being produced, for whom, under which requirements.

    Identical across every condition: the conditions differ in what they are told about
    the lesson, never in what they are asked to write.
    """

    model_config = ConfigDict(extra="forbid")

    artefact: str
    audience: str
    requirements: list[str] = Field(default_factory=list)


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
    # What the teacher's plan records as already taught, from its Previous knowledge
    # list. Lesson-level, and withheld from the baseline condition.
    entry_behaviour: list[str] = Field(default_factory=list)
    # Teaching/learning materials the plan lists. Lesson-level in every field plan —
    # one list for the whole lesson, never per step.
    instructional_materials: list[str] = Field(default_factory=list)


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


class StepActivityView(BaseModel):
    """One action in a lesson step, and who performs it."""

    model_config = ConfigDict(extra="ignore")

    who: str
    what: str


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
    # This step's position against the ordered lesson objectives. Sections are generated
    # by independent concurrent calls, so without it a unit cannot know what precedes it.
    current_step: int | None = None
    # The step's Teacher/Student activity narration, Gagne-coded. The raw narration never
    # travels: the artefact spec forbids writing about the lesson as an event.
    instructional_events: list[str] = Field(default_factory=list)
    # The Student Activity questions this step sets, as statements. No answers.
    student_tasks: list[str] = Field(default_factory=list)

    activities: list[StepActivityView] = Field(default_factory=list)
    assessment_points: list[str] = Field(default_factory=list)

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

    artefact_spec: ArtefactSpec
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
