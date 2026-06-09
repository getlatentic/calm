"""Assessment domain schemas — exit-ticket submissions + MCQ exit assessment."""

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


# --- Internal scoring contract (built server-side after MCQ grading) ---


class ExitAssessmentItemResponse(BaseModel):
    """One graded item (server-derived from the student's selected option)."""

    lesson_objective_id: str = Field(..., min_length=1)
    item_id: str | None = None
    is_correct: bool
    misconception_code: str | None = None


class ExitAssessmentObjectiveSurvey(BaseModel):
    """Per-objective post-class survey signal (emotive state)."""

    lesson_objective_id: str = Field(..., min_length=1)
    confidence: SignalLevel | None = None
    perceived_difficulty: SignalLevel | None = None


# --- Student-facing MCQ submission ---


class ExitAssessmentAnswer(BaseModel):
    """One MCQ answer: the option key the student selected."""

    item_id: str = Field(..., min_length=1)
    selected_option: str = Field(..., min_length=1)


class ExitAssessmentSubmitRequest(BaseModel):
    """Student submits selected MCQ options; the server grades them (correctness.

    + misconception from the chosen distractor) and scores the diagnostic.
    """

    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    answers: list[ExitAssessmentAnswer] = Field(..., min_length=1)
    survey: list[ExitAssessmentObjectiveSurvey] = Field(default_factory=list)
    diagnostic_id: str | None = Field(default=None, min_length=1)


# --- Question serving (no answers / misconceptions exposed) ---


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


class GenerateDiagnosticResponse(BaseModel):
    plan_version_id: str
    items_written: int


class AssessmentStatusResponse(BaseModel):
    """Per-lesson assessment state for the teacher's lesson-prep queue."""

    plan_version_id: str
    has_assessment: bool
    released: bool
