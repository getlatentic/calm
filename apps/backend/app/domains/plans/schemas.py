from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class PlanGenerateRequest(BaseModel):
    session_id: str = Field(..., min_length=1)
    time_budget_minutes: int = Field(40, ge=10, le=120)
    language_level: str = Field("simple")
    pedagogy_preferences: list[str] | None = Field(default=None)
    teacher_id: str | None = Field(default=None)


class PlanGenerateResponse(BaseModel):
    plan_id: str
    version_id: str
    lesson_plan_markdown: str
    plan_ir: dict[str, Any]
    session_id: str | None = None
    version_status: str = "draft"
    status: str = "ok"
    compiled_pack_id: str | None = None


class PlanApproveRequest(BaseModel):
    version_id: str = Field(..., min_length=1)
    approved_by: str | None = Field(default=None, min_length=1)


class PlanApproveResponse(BaseModel):
    plan_id: str
    version_id: str
    status: str
    approved_at: datetime | None
    approved_by: str | None


class PlanVersionSummary(BaseModel):
    plan_id: str
    version_id: str
    session_id: str
    subject: str
    track: str
    grade: str
    term: str | None = None
    week: int | None = None
    day_index: int | None = None
    topic: str | None = None
    subtopic: str | None = None
    status: str
    approved_at: datetime | None = None
    approved_by: str | None = None
    created_at: datetime | None = None
    pack_id: str | None = None
