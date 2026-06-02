from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.shared.json_types import JsonObject


class ArtefactPlanCreateRequest(BaseModel):
    artefact_type: ArtefactType = ArtefactType.POST_CLASS_REVIEW_PACK
    learner_id: str = Field(..., min_length=1)
    plan_version_id: str = Field(..., min_length=1)
    diagnostic_id: str | None = Field(default=None, min_length=1)


class ArtefactPlanResponse(BaseModel):
    artefact_plan_id: str
    artefact_type: ArtefactType
    scope: ArtefactScope
    plan_version_id: str
    learner_id: str | None = None
    status: str
    plan: JsonObject
    created_at: datetime | None = None


class ArtefactPlanBatchCreateRequest(BaseModel):
    artefact_type: ArtefactType = ArtefactType.POST_CLASS_REVIEW_PACK
    plan_version_id: str = Field(..., min_length=1)
    learner_ids: list[str] | None = None
    grade: str | None = Field(default=None, min_length=1)
    track: str | None = Field(default=None, min_length=1)
    field_of_study: str | None = Field(default=None, min_length=1)
    class_id: str | None = Field(default=None, min_length=1)
    max_retries: int = Field(1, ge=0, le=3)


class ArtefactPlanBatchResponse(BaseModel):
    batch_id: str
    plan_version_id: str
    artefact_type: ArtefactType
    learner_ids: list[str]
    artefact_plan_ids: list[str]
    artefact_build_job_ids: list[str]
    job_count: int


class ArtefactBuildJobCreateRequest(BaseModel):
    artefact_type: ArtefactType = ArtefactType.POST_CLASS_REVIEW_PACK
    plan_version_id: str = Field(..., min_length=1)
    artefact_plan_id: str | None = Field(default=None, min_length=1)
    run_sync: bool = False
    allow_unapproved: bool = False
    max_retries: int = Field(1, ge=0, le=3)


class ArtefactBuildJobResponse(BaseModel):
    artefact_build_job_id: str
    artefact_type: ArtefactType
    scope: ArtefactScope
    plan_version_id: str
    artefact_plan_id: str | None = None
    artefact_id: str | None = None
    learner_id: str | None = None
    batch_id: str | None = None
    status: str
    error_message: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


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


class ArtefactApproveRequest(BaseModel):
    reviewed_by: str | None = Field(default="teacher", min_length=1)


class BasePackEnsureRequest(BaseModel):
    plan_version_id: str = Field(..., min_length=1)


class MissingPackStudentResponse(BaseModel):
    student_id: str
    full_name: str


class RegenerateStudentPackRequest(BaseModel):
    plan_version_id: str = Field(..., min_length=1)
    # Omit student_id to (re)generate every student that submitted but has no pack.
    student_id: str | None = None


class RegenerateStudentPackResponse(BaseModel):
    plan_version_id: str
    queued_student_ids: list[str]


class ArtefactExportResponse(BaseModel):
    artefact_id: str
    artefact_refs: JsonObject
