from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.shared.experiment_enums import FocalCaseType, Hypothesis, PacketStatus
from app.shared.json_types import JsonObject
from app.shared.schema_base import AuditScore, LikertScore, StrictRequest


class EvaluationRaterSessionRequest(StrictRequest):
    display_name: str = Field(..., min_length=2, max_length=128)


class EvaluationRaterResponse(BaseModel):
    rater_id: str
    display_name: str
    created_at: datetime | None = None
    updated_at: datetime | None = None


class EvaluationRubricCriterionResponse(BaseModel):
    criterion_id: str
    label: str
    # Teacher-friendly alias shown to raters; falls back to ``label``.
    display_label: str = ""
    description: str
    scale_min: int
    scale_max: int


class EvaluationMetaResponse(BaseModel):
    institution_name: str
    study_title: str
    textbook_name: str


class EvaluationMajorIssueFlagResponse(BaseModel):
    key: str
    label: str
    description: str = ""


class EvaluationObjectiveResponse(BaseModel):
    lesson_objective_id: str
    objective_text: str | None = None


class EvaluationReferenceSheetResponse(BaseModel):
    subject: str | None = None
    grade: str | None = None
    term: str | None = None
    week: int | None = None
    topic: str | None = None
    subtopic: str | None = None
    theme: str | None = None
    curriculum_objectives: list[str] = Field(default_factory=list)
    # Derived from session_plan.steps[*].title so the rater can judge whether
    # the revision note matches the taught lesson arc.
    lesson_sequence: list[str] = Field(default_factory=list)
    instructional_materials: list[str] = Field(default_factory=list)
    # Textbook references are intentionally absent from the rater-facing sheet
    # (Final Evaluation Protocol) — they live in the source-grounding audit.


class EvaluationReviewPackResponse(BaseModel):
    scope: str
    manifest: JsonObject


class EvaluationLearnerStateCardResponse(BaseModel):
    focal_case_type: FocalCaseType
    curriculum_profile: JsonObject | None = None
    preferences: JsonObject | None = None
    mastered_sections: list[JsonObject] = Field(default_factory=list)
    objective_states: list[JsonObject] = Field(default_factory=list)
    selection_metadata: JsonObject | None = None


class EvaluationH2SectionContextResponse(BaseModel):
    section_id: str
    step_id: str
    title: str | None = None
    step_kind: str | None = None
    instructional_type: str | None = None
    lesson_objective_id: str
    objective_text: str | None = None
    base_step: JsonObject
    candidate_step: JsonObject | None = None
    candidate_missing: bool = False


class EvaluationRatingResponse(BaseModel):
    rating_id: str
    evaluation_packet_id: str
    rater_id: str
    hypothesis: Hypothesis
    overall_score: float
    rubric_scores: dict[str, float | None] = Field(default_factory=dict)
    section_scores: JsonObject | None = None
    diagnostic_scores: JsonObject | None = None
    notes: JsonObject | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    submitted_at: datetime | None = None


class EvaluationPacketQueueItemResponse(BaseModel):
    evaluation_packet_id: str
    packet_code: str
    hypothesis: Hypothesis
    status: PacketStatus
    created_at: datetime | None = None
    rating: EvaluationRatingResponse | None = None


class H1PacketDetailResponse(BaseModel):
    evaluation_packet_id: str
    packet_code: str
    hypothesis: Hypothesis
    status: PacketStatus
    lesson_title: str | None = None
    lesson_subtitle: str | None = None
    objectives: list[EvaluationObjectiveResponse] = Field(default_factory=list)
    reference_sheet: EvaluationReferenceSheetResponse
    candidate_pack: EvaluationReviewPackResponse
    rubric: list[EvaluationRubricCriterionResponse] = Field(default_factory=list)
    major_issue_flags: list[EvaluationMajorIssueFlagResponse] = Field(default_factory=list)
    existing_rating: EvaluationRatingResponse | None = None


class H2PacketDetailResponse(BaseModel):
    evaluation_packet_id: str
    packet_code: str
    hypothesis: Hypothesis
    status: PacketStatus
    lesson_title: str | None = None
    lesson_subtitle: str | None = None
    objectives: list[EvaluationObjectiveResponse] = Field(default_factory=list)
    base_pack: EvaluationReviewPackResponse
    focal_learner: EvaluationLearnerStateCardResponse
    candidate_pack: EvaluationReviewPackResponse
    sections: list[EvaluationH2SectionContextResponse] = Field(default_factory=list)
    rubric: list[EvaluationRubricCriterionResponse] = Field(default_factory=list)
    existing_rating: EvaluationRatingResponse | None = None


class H1PacketRatingSaveRequest(StrictRequest):
    rubric_scores: dict[str, int] = Field(default_factory=dict)
    notes: JsonObject | None = None


class H2SectionRatingSaveRequest(StrictRequest):
    section_id: str = Field(..., min_length=1)
    learner_state_suitability: LikertScore
    scaffolding_appropriateness: LikertScore
    challenge_calibration: LikertScore
    misconception_support: LikertScore | None = None
    objective_preservation: LikertScore


class H2PacketRatingSaveRequest(StrictRequest):
    # Candidate (P1, personalised) section scores — always required.
    section_scores: list[H2SectionRatingSaveRequest] = Field(..., min_length=1)
    # Base (P0, class version) section scores — optional, so the rater can also
    # rate the class version independently. When present it must cover the same
    # sections as ``section_scores``.
    base_section_scores: list[H2SectionRatingSaveRequest] | None = None
    notes: JsonObject | None = None


# --- Offline (bulk) rating import ---


class RatingImportRow(BaseModel):
    packet_code: str = Field(..., min_length=1)
    rater_name: str = Field(..., min_length=2)
    overall_score: float = Field(..., ge=0)
    rubric_scores: dict[str, float] = Field(default_factory=dict)
    notes: str | None = None


class RatingImportRequest(StrictRequest):
    ratings: list[RatingImportRow] = Field(..., min_length=1)


# --- Source-grounding audit (C2-C4) ---


class SourceAuditBuildResponse(BaseModel):
    created: int
    dropped: int
    skipped_executions: int


class SourceAuditQueueItemResponse(BaseModel):
    audit_item_id: str
    condition_code: str
    lesson_objective_id: str | None = None
    objective_text: str | None = None
    source_ref: str | None = None
    status: str
    rated: bool = False


class SourceAuditRatingResponse(BaseModel):
    rating_id: str
    source_relevance: int
    support_sufficiency: int
    faithfulness: int
    scope_correctness: int
    source_grounding_score: float
    submitted_at: datetime | None = None


class SourceAuditItemDetailResponse(BaseModel):
    audit_item_id: str
    condition_code: str
    lesson_objective_id: str | None = None
    objective_text: str | None = None
    generated_excerpt: str
    source_ref: str | None = None
    source_record_id: str | None = None
    source_excerpt: str | None = None
    scope_boundary: str | None = None
    criteria: list[EvaluationRubricCriterionResponse] = Field(default_factory=list)
    existing_rating: SourceAuditRatingResponse | None = None


class SourceAuditRatingSaveRequest(StrictRequest):
    source_relevance: AuditScore
    support_sufficiency: AuditScore
    faithfulness: AuditScore
    scope_correctness: AuditScore
    notes: JsonObject | None = None


# --- Rater assignments (Phase H) ---


class RaterAssignmentH1Request(StrictRequest):
    """Assign one rater to one H1 lesson — expands to all C0–C3 packets."""

    rater_id: str = Field(..., min_length=1)
    lesson_period_id: uuid.UUID


class RaterAssignmentH2Request(StrictRequest):
    """Assign one rater to one H2 focal learner — expands to P0+P1 packets."""

    rater_id: str = Field(..., min_length=1)
    focal_case_id: str = Field(..., min_length=1)


class RaterAssignmentAuditRequest(StrictRequest):
    """Assign one rater to one source-audit item; ``is_adjudicator`` sets the slot."""

    rater_id: str = Field(..., min_length=1)
    is_adjudicator: bool = False


class RaterAssignmentResponse(BaseModel):
    assignment_id: str
    experiment_id: str
    rater_id: str
    hypothesis: str
    scope_id: str
    is_adjudicator: bool


class MyQueueLineResponse(BaseModel):
    assignment_id: str
    hypothesis: str
    scope_id: str
    is_adjudicator: bool


class MyQueueResponse(BaseModel):
    rater_id: str
    h1: list[MyQueueLineResponse] = Field(default_factory=list)
    h2: list[MyQueueLineResponse] = Field(default_factory=list)
    audit: list[MyQueueLineResponse] = Field(default_factory=list)


# --- Per-experiment assignment picker (Phase J) ---


class AssignedRaterResponse(BaseModel):
    """One rater currently holding a slot.

    The assignment id is carried so the UI can later add a remove action
    without re-resolving the (rater, scope) pair.
    """

    assignment_id: str
    rater_id: str
    display_name: str
    is_adjudicator: bool = False


class H1AssignmentSlotResponse(BaseModel):
    """The single H1 slot for an experiment — one lesson, up to 3 raters."""

    lesson_period_id: str
    lesson_title: str | None = None
    raters: list[AssignedRaterResponse] = Field(default_factory=list)
    capacity: int


class H2AssignmentSlotResponse(BaseModel):
    """One H2 focal case — up to 3 raters cover its P0+P1 pair."""

    focal_case_id: str
    student_id: str
    student_full_name: str | None = None
    focal_case_type: str
    raters: list[AssignedRaterResponse] = Field(default_factory=list)
    capacity: int


class AuditAssignmentSlotResponse(BaseModel):
    """One source-audit item — 2 raters + 1 optional adjudicator."""

    audit_item_id: str
    raters: list[AssignedRaterResponse] = Field(default_factory=list)
    adjudicators: list[AssignedRaterResponse] = Field(default_factory=list)
    capacity: int
    adjudicator_capacity: int


class ExperimentAssignmentsResponse(BaseModel):
    """Every assignment slot for one experiment, grouped by hypothesis."""

    experiment_id: str
    h1: H1AssignmentSlotResponse | None = None
    h2: list[H2AssignmentSlotResponse] = Field(default_factory=list)
    audit: list[AuditAssignmentSlotResponse] = Field(default_factory=list)
