"""Personalization domain schemas — programs and batch compilation."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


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


class ProgramGenerateRequest(BaseModel):
    student_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    diagnostic_id: str | None = Field(default=None, min_length=1)


class PersonalizationProgramResponse(BaseModel):
    program_id: str
    student_id: str
    plan_version_id: str
    status: str
    program_ir: dict[str, Any]
    created_at: datetime | None = None


# ── Aliases for backward compatibility ──
ProgramResponse = PersonalizationProgramResponse
