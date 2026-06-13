from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.shared.json_types import JsonObject
from app.shared.schema_base import StrictRequest


class ArtefactResponse(BaseModel):
    artefact_id: str
    artefact_type: ArtefactType
    scope: ArtefactScope
    plan_version_id: str
    artefact_plan_id: str | None = None
    learner_id: str | None = None
    manifest: JsonObject
    artefact_refs: JsonObject | None = None
    review_status: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime | None = None


class ArtefactApproveRequest(StrictRequest):
    reviewed_by: str | None = Field(default="teacher", min_length=1)


class BasePackEnsureRequest(StrictRequest):
    plan_version_id: str = Field(..., min_length=1)


class MissingPackStudentResponse(BaseModel):
    student_id: str
    full_name: str


class ReviewPackStatusResponse(BaseModel):
    """Status-only view of a learner's pack — no manifest.

    Pending pack content is never exposed to the student; this surface only
    carries whether one is awaiting review or approved.
    """

    plan_version_id: str
    review_status: str


class RegenerateStudentPackRequest(StrictRequest):
    plan_version_id: str = Field(..., min_length=1)
    # Omit student_id to (re)generate every student that submitted but has no pack.
    student_id: str | None = None


class RegenerateStudentPackResponse(BaseModel):
    plan_version_id: str
    queued_student_ids: list[str]


class ArtefactExportResponse(BaseModel):
    artefact_id: str
    artefact_refs: JsonObject
