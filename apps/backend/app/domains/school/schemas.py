"""School domain schemas."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel


class WorkspaceResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    term_class_subject_id: uuid.UUID
    name: str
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
