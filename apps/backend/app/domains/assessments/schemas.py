"""Assessment domain schemas — exit-ticket submissions + graded exit assessment."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.shared.json_types import JsonObject

SignalLevel = Literal["low", "medium", "high"]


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


class ExitAssessmentItemResponse(BaseModel):
    """One graded item from the student-facing exit assessment."""

    lesson_objective_id: str = Field(..., min_length=1)
    item_id: str | None = None
    is_correct: bool
    misconception_code: str | None = None


class ExitAssessmentObjectiveSurvey(BaseModel):
    """Post-class survey signals the student self-reports per objective."""

    lesson_objective_id: str = Field(..., min_length=1)
    confidence: SignalLevel | None = None
    perceived_difficulty: SignalLevel | None = None


class ExitAssessmentSubmitRequest(BaseModel):
    """Student submits raw graded responses; the server scores them into the
    objective-indexed diagnostic that drives personalisation."""

    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    item_responses: list[ExitAssessmentItemResponse] = Field(..., min_length=1)
    survey: list[ExitAssessmentObjectiveSurvey] = Field(default_factory=list)
    diagnostic_id: str | None = Field(default=None, min_length=1)


class ExitAssessmentObjectiveQuestions(BaseModel):
    lesson_objective_id: str
    objective_text: str | None = None
    items: list[JsonObject] = Field(default_factory=list)


class ExitAssessmentQuestionsResponse(BaseModel):
    plan_version_id: str
    subject: str | None = None
    topic: str | None = None
    subtopic: str | None = None
    objectives: list[ExitAssessmentObjectiveQuestions] = Field(default_factory=list)
