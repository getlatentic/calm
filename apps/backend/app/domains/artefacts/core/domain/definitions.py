from __future__ import annotations

from dataclasses import dataclass

from pydantic import BaseModel

from app.domains.artefacts.core.domain.base import ArtefactBuilder
from app.domains.artefacts.core.domain.types import ArtefactType

ErasedArtefactBuilder = ArtefactBuilder[BaseModel, BaseModel, BaseModel, BaseModel]


@dataclass(frozen=True)
class AuthoredArtefactDefinition:
    artefact_type: ArtefactType
    lifecycle_owner: str
    drafting_owner: str
    supports_async_build: bool = False


@dataclass(frozen=True)
class AdaptiveArtefactDefinition:
    artefact_type: ArtefactType
    lifecycle_owner: str
    drafting_owner: str
    builder: ErasedArtefactBuilder
    supports_async_build: bool = True


ArtefactTypeDefinition = AuthoredArtefactDefinition | AdaptiveArtefactDefinition
