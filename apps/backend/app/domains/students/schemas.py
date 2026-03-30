"""Student domain schemas."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class StudentCreateRequest(BaseModel):
    student_id: str | None = None
    code: str
    full_name: str = Field(..., min_length=1)
    grade: str = Field(..., min_length=1)
    track: str = Field(..., min_length=1)
    class_id: str | None = Field(default=None, min_length=1)
    field_of_study: str | None = Field(default=None, min_length=1)
    trade_subject: str | None = Field(default=None, min_length=1)
    field_core_subjects: list[str] | None = None
    language_level: str | None = Field(default=None, min_length=1)
    pace_preference: str | None = Field(default=None, min_length=1)
    time_budget_minutes: int | None = None


class StudentUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=1)
    code: str | None = Field(default=None, min_length=1)
    grade: str | None = Field(default=None, min_length=1)
    track: str | None = Field(default=None, min_length=1)
    class_id: str | None = Field(default=None, min_length=1)
    field_of_study: str | None = Field(default=None, min_length=1)
    trade_subject: str | None = Field(default=None, min_length=1)
    field_core_subjects: list[str] | None = None
    language_level: str | None = Field(default=None, min_length=1)
    pace_preference: str | None = Field(default=None, min_length=1)
    time_budget_minutes: int | None = None


class StudentResponse(BaseModel):
    student_id: str
    code: str | None = None
    full_name: str
    grade: str
    track: str
    class_id: uuid.UUID | str | None = None
    class_name: str | None = None
    field_of_study: str | None = None
    trade_subject: str | None = None
    field_core_subjects: list[str] | None = None
    language_level: str | None = None
    pace_preference: str | None = None
    time_budget_minutes: int | None = None
    created_at: datetime | None = None


class PaginatedStudentResponse(BaseModel):
    data: list[StudentResponse]
    total: int
    page: int
    page_size: int


class SubjectCatalogResponse(BaseModel):
    curriculum: str | None = None
    subject_slots: dict[str, Any]
    core_compulsory_subjects: list[str]
    fields_of_study: dict[str, list[str]]
    trade_subjects: list[str]
