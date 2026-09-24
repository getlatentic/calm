"""Request and response bodies for material types and materials."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.materials.domain.types import Level, MaterialType
from app.shared.json_types import JsonObject
from app.shared.schema_base import StrictRequest


class SpecBody(StrictRequest):
    """A spec's content: what a material of the type is and must do (α, β, γ, F, R, D)."""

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
    def of(cls, spec: MaterialSpecification) -> SpecResponse:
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


class MaterialTypeResponse(BaseModel):
    type: MaterialType
    spec: SpecResponse


class GenerateMaterialRequest(StrictRequest):
    plan_version_id: str = Field(..., min_length=1)
    type: MaterialType
    level: Level = Level.CLASS
    #: The revision pack's pipeline version, by date; the latest when omitted.
    pipeline: str | None = None


class MaterialSummary(BaseModel):
    id: str
    type: MaterialType
    level: Level
    plan_version_id: str
    student_id: str | None
    version: int
    review_status: str
    created_at: datetime | None
    provenance: JsonObject


class MaterialResponse(MaterialSummary):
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
