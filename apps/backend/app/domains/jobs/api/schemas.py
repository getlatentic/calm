"""What a caller following a job reads."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel

from app.shared.json_types import JsonObject


class JobStatus(BaseModel):
    """A job's progress: ``result`` once it has succeeded, ``error`` once it has not."""

    job_id: str
    kind: str
    subject: str | None
    state: str
    attempts: int
    error: str | None
    result: JsonObject | None
    created_at: datetime | None
    finished_at: datetime | None


class JobAccepted(BaseModel):
    """The job now doing what was asked; follow it at ``/jobs/{job_id}``."""

    job_id: str
