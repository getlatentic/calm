"""Curriculum domain schemas (syllabus-related)."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class LessonPeriodResponse(BaseModel):
    id: uuid.UUID
    scheme_of_work_id: uuid.UUID
    period_number: int
    title: str | None = None
    subtopic_id: str | None
    subtopic_title: str | None = None


class SchemeOfWorkResponse(BaseModel):
    id: uuid.UUID
    term_class_subject_id: uuid.UUID
    week_number: int
    title: str
    objectives: dict[str, Any] | None
    lesson_periods: list[LessonPeriodResponse] = []


class TermClassSubjectResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    term: str
    year: str
    weeks: list[SchemeOfWorkResponse] = []
    created_at: datetime | None


class SchemeOfWorkUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1)
    objectives: dict[str, Any] | None = None


class LessonPeriodCreateRequest(BaseModel):
    period_number: int = Field(..., ge=1)
    subtopic_id: str = Field(..., min_length=1)


class LessonPeriodUpdateRequest(BaseModel):
    subtopic_id: str | None = Field(default=None, min_length=1)
    period_number: int | None = Field(default=None, ge=1)


# ── Aliases for backward compatibility ──
SyllabusWeekUpdateRequest = SchemeOfWorkUpdateRequest
SyllabusDayCreateRequest = LessonPeriodCreateRequest
SyllabusDayUpdateRequest = LessonPeriodUpdateRequest
