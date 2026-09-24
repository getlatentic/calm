"""List the registered kinds of material, each with its full specification."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyMaterialSpecifications,
)
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/artefacts/materials", tags=["materials"])


class MaterialSpecificationResponse(BaseModel):
    kind: ArtefactType
    revision: int
    material: str
    audience: str
    levels: list[ArtefactScope]
    structure: list[str]
    requirements: list[str]
    adaptable: list[str]


def _response(specification: MaterialSpecification) -> MaterialSpecificationResponse:
    return MaterialSpecificationResponse(
        kind=specification.kind,
        revision=specification.revision,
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
    db: AsyncSession = Depends(get_db),
) -> list[MaterialSpecificationResponse]:
    """The current stored revision of every kind."""
    specifications = await SqlAlchemyMaterialSpecifications().all_current(db)
    return [_response(specification) for specification in specifications]
