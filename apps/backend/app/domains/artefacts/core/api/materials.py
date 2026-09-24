"""List the registered kinds of material, each with its full specification."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.materials import MATERIALS
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/artefacts/materials", tags=["materials"])


class MaterialSpecificationResponse(BaseModel):
    kind: ArtefactType
    material: str
    audience: str
    levels: list[ArtefactScope]
    structure: list[str]
    requirements: list[str]
    adaptable: list[str]


def _response(specification: MaterialSpecification) -> MaterialSpecificationResponse:
    return MaterialSpecificationResponse(
        kind=specification.kind,
        material=specification.material,
        audience=specification.audience,
        levels=sorted(specification.levels, key=lambda level: level.value),
        structure=list(specification.structure),
        requirements=list(specification.requirements),
        adaptable=list(specification.adaptable),
    )


@router.get("", response_model=list[MaterialSpecificationResponse])
async def list_materials(
    _actor: Actor = Depends(requires(obj="material:*", act="read")),
) -> list[MaterialSpecificationResponse]:
    """Every registered kind, in registration order."""
    return [_response(MATERIALS.specification(kind)) for kind in MATERIALS.kinds()]
