from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class CompilerJobCreateRequest(BaseModel):
    plan_version_id: str = Field(..., min_length=1)
    student_id: str | None = Field(default=None, min_length=1)
    program_id: str | None = Field(default=None, min_length=1)
    batch_id: str | None = Field(default=None, min_length=1)
    run_sync: bool = False
    allow_unapproved: bool = False
    max_retries: int = Field(1, ge=0, le=3)


class CompilerJobResponse(BaseModel):
    job_id: str
    plan_version_id: str
    status: str
    pack_id: str | None = None
    student_id: str | None = None
    program_id: str | None = None
    batch_id: str | None = None
    error_message: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class CompilerJobStatusResponse(BaseModel):
    job_id: str
    plan_version_id: str
    status: str
    pack_id: str | None = None
    student_id: str | None = None
    program_id: str | None = None
    batch_id: str | None = None
    error_message: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class StudyPackResponse(BaseModel):
    pack_id: str
    plan_version_id: str
    student_id: str | None = None
    program_id: str | None = None
    manifest: dict[str, Any]
    artifact_refs: dict[str, Any] | None = None
    created_at: datetime | None = None


class StudyPackExportResponse(BaseModel):
    pack_id: str
    artifact_refs: dict[str, Any]


class StudyPackSummaryResponse(BaseModel):
    pack_id: str
    plan_version_id: str
    student_id: str | None = None
    subject: str | None = None
    track: str | None = None
    grade: str | None = None
    term: str | None = None
    week: int | None = None
    topic: str | None = None
    subtopic: str | None = None
    created_at: datetime | None = None


# ── Aliases for backward compatibility ──
PackResponse = StudyPackResponse
PackExportResponse = StudyPackExportResponse
PackSummaryResponse = StudyPackSummaryResponse


class CompilerJobListResponse(BaseModel):
    job_id: str
    plan_version_id: str
    status: str
    pack_id: str | None = None
    student_id: str | None = None
    program_id: str | None = None
    batch_id: str | None = None
    error_message: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
