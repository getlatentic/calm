from __future__ import annotations

from app.domains.artefacts.core.domain.definitions import (
    AdaptiveArtefactDefinition,
    ArtefactTypeDefinition,
    ErasedArtefactBuilder,
)
from app.domains.artefacts.core.domain.types import ArtefactType


class ArtefactTypeRegistry:
    def __init__(self) -> None:
        self._definitions: dict[ArtefactType, ArtefactTypeDefinition] = {}

    def register(self, definition: ArtefactTypeDefinition) -> None:
        if definition.artefact_type in self._definitions:
            raise ValueError(f"artefact_type_already_registered:{definition.artefact_type}")
        self._definitions[definition.artefact_type] = definition

    def definition_for(self, artefact_type: ArtefactType) -> ArtefactTypeDefinition:
        try:
            return self._definitions[artefact_type]
        except KeyError as exc:
            raise ValueError(f"unknown_artefact_type:{artefact_type}") from exc

    def builder_for(
        self,
        artefact_type: ArtefactType,
    ) -> ErasedArtefactBuilder:
        definition = self.definition_for(artefact_type)
        if isinstance(definition, AdaptiveArtefactDefinition):
            return definition.builder
        raise ValueError(f"artefact_type_has_no_builder:{artefact_type}")
