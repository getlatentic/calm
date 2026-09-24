"""Request and response bodies for content types and content."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.artefacts.types.post_class_review_pack.domain.expert_sources import ExpertSources
from app.domains.content.domain.types import Audience, ContentType, Level
from app.shared.json_types import JsonObject
from app.shared.schema_base import StrictRequest


class SpecBody(StrictRequest):
    """A spec's content: what content of the type is and must do (α, β, γ, F, R, D)."""

    material: str = Field(..., min_length=1)
    audience: str = Field(..., min_length=1)
    levels: list[Level] = Field(..., min_length=1)
    structure: list[str] = Field(..., min_length=1)
    requirements: list[str] = Field(..., min_length=1)
    adaptable: list[str] = Field(default_factory=list)

    def as_fields(self) -> dict[str, object]:
        return {
            "material": self.material,
            "audience": self.audience,
            "levels": [level.stored_as.value for level in self.levels],
            "structure": self.structure,
            "requirements": self.requirements,
            "adaptable": self.adaptable,
        }


class SpecResponse(BaseModel):
    revision: int
    material: str
    audience: str
    levels: list[Level]
    structure: list[str]
    requirements: list[str]
    adaptable: list[str]

    @classmethod
    def of(cls, spec: ContentSpecification) -> SpecResponse:
        return cls(
            revision=spec.revision,
            material=spec.material,
            audience=spec.audience,
            levels=sorted(
                (Level.of(scope.value) for scope in spec.levels), key=lambda level: level.value
            ),
            structure=list(spec.structure),
            requirements=list(spec.requirements),
            adaptable=list(spec.adaptable),
        )


class ContentTypeResponse(BaseModel):
    type: ContentType
    label: str
    audience: Audience
    made_from_a_plan_version: bool
    spec: SpecResponse

    @classmethod
    def of(cls, type: ContentType, spec: ContentSpecification) -> ContentTypeResponse:
        return cls(
            type=type,
            label=type.label,
            audience=type.audience,
            made_from_a_plan_version=type.made_from_a_plan_version,
            spec=SpecResponse.of(spec),
        )


class GenerateContentRequest(StrictRequest):
    plan_version_id: str = Field(..., min_length=1)
    type: ContentType
    level: Level = Level.CLASS
    #: The revision note's pipeline version, by date; the latest when omitted.
    pipeline: str | None = None
    #: The expert content a revision note is grounded in; the lesson note when omitted.
    sources: ExpertSources | None = None


class ContentSummary(BaseModel):
    id: str
    type: ContentType
    level: Level
    plan_version_id: str
    student_id: str | None
    version: int
    review_status: str
    created_at: datetime | None
    provenance: JsonObject
    #: Its lesson's study has concluded: it can be read, never changed.
    read_only: bool


class ContentResponse(ContentSummary):
    content: JsonObject


class RevisionRequest(StrictRequest):
    feedback: str = Field(..., min_length=1)


class RevisionResponse(BaseModel):
    turn_number: int
    feedback: str
    summary: str | None
    created_at: datetime


class ApprovalRequest(StrictRequest):
    #: The version the teacher reviewed; an approval of an older version is refused (409).
    expected_version: int


class ApprovalResponse(BaseModel):
    id: str
    approved_version: int
    approved_by: str | None
    approved_at: datetime
