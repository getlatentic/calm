"""Assessment domain schemas — exit-ticket submissions."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.shared.json_types import JsonObject


class ExitTicketSubmissionCreateRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    results: JsonObject
    diagnostic_id: str | None = Field(default=None, min_length=1)


class ExitTicketSubmissionResponse(BaseModel):
    diagnostic_id: str
    student_id: str
    plan_version_id: str
    created_at: datetime | None = None


class GenerateItemsRequest(BaseModel):
    plan_version_id: str = Field(..., min_length=1)
    items_per_objective: int = Field(default=2, ge=1, le=4)
    force: bool = False


class AssessmentOption(BaseModel):
    key: str
    text: str


class AssessmentItemView(BaseModel):
    """A question as shown to the student — the correct answer is NOT included."""

    item_id: str
    lesson_objective_id: str | None = None
    objective_text: str | None = None
    stem: str
    options: list[AssessmentOption]


class AssessmentView(BaseModel):
    plan_version_id: str
    subject: str | None = None
    subtopic: str | None = None
    item_count: int
    items: list[AssessmentItemView]


class AssessmentAnswer(BaseModel):
    item_id: str
    choice: str


class GradeAssessmentRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    answers: list[AssessmentAnswer] = Field(default_factory=list)
    # Optional lesson-level survey (confidence/pace/notes) folded into the results.
    survey: JsonObject | None = None


class ObjectiveScore(BaseModel):
    lesson_objective_id: str
    correct: int
    total: int
    mastery: float


class GradeAssessmentResponse(BaseModel):
    diagnostic_id: str
    student_id: str
    plan_version_id: str
    total_correct: int
    total_items: int
    objective_scores: list[ObjectiveScore]
