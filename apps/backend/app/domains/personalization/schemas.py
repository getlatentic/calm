from __future__ import annotations

from datetime import datetime
from typing import Any
import uuid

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


class BatchPersonalizationRequest(BaseModel):
    plan_version_id: str = Field(..., min_length=1)
    grade: str | None = Field(default=None, min_length=1)
    track: str | None = Field(default=None, min_length=1)
    field_of_study: str | None = Field(default=None, min_length=1)
    class_id: str | None = Field(default=None, min_length=1)
    student_ids: list[str] | None = None
    max_retries: int = Field(1, ge=0, le=3)


class BatchPersonalizationResponse(BaseModel):
    batch_id: str
    plan_version_id: str
    job_count: int
    student_ids: list[str]
    job_ids: list[str]


class DiagnosticCreateRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    results: dict[str, Any]
    diagnostic_id: str | None = Field(default=None, min_length=1)


class DiagnosticResponse(BaseModel):
    diagnostic_id: str
    student_id: str
    plan_version_id: str
    created_at: datetime | None = None


class ProgramGenerateRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    diagnostic_id: str | None = Field(default=None, min_length=1)


class ProgramResponse(BaseModel):
    program_id: str
    student_id: str
    plan_version_id: str
    status: str
    program_ir: dict[str, Any]
    created_at: datetime | None = None


class WorkspaceResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    name: str # The display name (e.g. SS1 Mathematics)
    subject_name: str | None
    subject_code: str | None
    grade_level: str | None
    term: str | None
    is_primary: bool
    teacher_id: str
    settings: dict[str, Any] | None = None
    created_at: datetime | None = None


class ClassResponse(BaseModel):
    id: uuid.UUID
    name: str
    grade: str | None = None


class SyllabusDayResponse(BaseModel):
    id: uuid.UUID
    week_id: uuid.UUID
    day_number: int
    sub_topic: str
    description: str | None


class SyllabusWeekResponse(BaseModel):
    id: uuid.UUID
    scheme_id: uuid.UUID
    week_number: int
    topic: str
    objectives: dict[str, Any] | None
    days: list[SyllabusDayResponse] = []


class SchemeOfWorkResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    term: str
    year: str
    weeks: list[SyllabusWeekResponse] = []
    created_at: datetime | None


class SyllabusWeekUpdateRequest(BaseModel):
    topic: str | None = Field(default=None, min_length=1)
    objectives: dict[str, Any] | None = None


class SyllabusDayCreateRequest(BaseModel):
    day_number: int = Field(..., ge=1)
    sub_topic: str = Field(..., min_length=1)
    description: str | None = None


class SyllabusDayUpdateRequest(BaseModel):
    sub_topic: str | None = Field(default=None, min_length=1)
    description: str | None = None
    day_number: int | None = Field(default=None, ge=1)
