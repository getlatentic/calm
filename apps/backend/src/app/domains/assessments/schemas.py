"""Assessment domain schemas — exit-ticket submissions + MCQ exit assessment."""

from __future__ import annotations

from typing import Literal

from calm.json_types import JsonObject
from calm.learners.answers import (
    ExitAssessmentAnswer,
    ExitAssessmentObjectiveSurvey,
    ExitAssessmentSessionSurvey,
)
from pydantic import BaseModel, Field

from app.shared.schema_base import UtcDatetime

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
    created_at: UtcDatetime | None = None
    #: The answers are in and the survey is still to come.
    survey_pending: bool = False


# --- Internal scoring contract (built server-side after MCQ grading) ---


# --- Student-facing MCQ submission ---


class ExitAssessmentSubmitRequest(BaseModel):
    """Student submits selected MCQ options; the server grades them (correctness.

    + misconception from the chosen distractor) and scores the diagnostic.
    """

    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    answers: list[ExitAssessmentAnswer] = Field(..., min_length=1)
    survey: list[ExitAssessmentObjectiveSurvey] = Field(default_factory=list)
    # Session-level Interest + Affect (asked once per subtopic session).
    session_survey: ExitAssessmentSessionSurvey | None = None
    diagnostic_id: str | None = Field(default=None, min_length=1)
    # True = the survey arrives in a follow-up call (two-step student flow);
    # defer pack generation until it lands. One-shot callers (synthetic class,
    # offline imports) leave this False and keep the original behaviour.
    survey_pending: bool = False


class ExitAssessmentSurveyAttachRequest(BaseModel):
    """Step 2 of the student flow: attach the post-class survey to a diagnostic.

    The answers were already graded; this completes the evidence (per-objective
    Confidence/Difficulty + session Interest/Affect) and triggers pack generation.
    """

    survey: list[ExitAssessmentObjectiveSurvey] = Field(default_factory=list)
    session_survey: ExitAssessmentSessionSurvey | None = None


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


class AssessmentStatusResponse(BaseModel):
    """Per-lesson assessment state for the teacher's lesson-prep queue."""

    plan_version_id: str
    has_assessment: bool
    released: bool
