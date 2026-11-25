"""The self-study HTTP contract."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.domains.self_study.domain.rules import MAX_QUESTION_CHARS


class TopicOut(BaseModel):
    plan_version_id: str
    title: str
    topic: str | None
    subject: str | None
    grade: str | None
    term: str | None
    week: int | None
    quick_check_length: int


class GuestOut(BaseModel):
    guest_token: str


class StartSessionIn(BaseModel):
    plan_version_id: str = Field(..., min_length=1, max_length=64)


class CheckQuestionOut(BaseModel):
    item_id: str
    kind: str
    stem: str
    options: dict[str, str] | None
    answer: str | None


class SessionOut(BaseModel):
    session_id: str
    plan_version_id: str
    title: str
    status: str
    questions: list[CheckQuestionOut]
    questions_correct: int | None
    questions_total: int | None
    overall_band: str | None
    sections_total: int | None
    steps: list[dict[str, Any]]
    sections_read: int
    failure: str | None


class AnswersIn(BaseModel):
    answers: dict[str, str] = Field(..., min_length=1, max_length=20)


class SessionSummaryOut(BaseModel):
    session_id: str
    title: str
    status: str
    created_at: datetime


class ReadingIn(BaseModel):
    sections_read: int = Field(..., ge=0, le=100)


class QuestionIn(BaseModel):
    step_id: str = Field(..., min_length=1, max_length=64)
    question: str = Field(..., min_length=1, max_length=MAX_QUESTION_CHARS)


class TutorReplyOut(BaseModel):
    answer: str
    refused: bool


class OverviewRowOut(BaseModel):
    session_id: str
    title: str
    overall_band: str | None
    status: str
    sections_read: int
    sections_total: int | None
    questions_asked: int
    created_at: datetime
