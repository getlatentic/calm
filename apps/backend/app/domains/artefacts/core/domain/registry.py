"""The kinds of material an instantiation can generate, one specification each."""

from __future__ import annotations

from collections.abc import Iterable

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactType


class MaterialRegistry:
    """Every registered kind, keyed by its artefact type, in registration order."""

    def __init__(self, specifications: Iterable[MaterialSpecification] = ()) -> None:
        self._specifications: dict[ArtefactType, MaterialSpecification] = {}
        for specification in specifications:
            self.register(specification)

    def register(self, specification: MaterialSpecification) -> None:
        if specification.kind in self._specifications:
            raise ValueError(f"material_already_registered:{specification.kind.value}")
        self._specifications[specification.kind] = specification

    def specification(self, kind: ArtefactType) -> MaterialSpecification:
        try:
            return self._specifications[kind]
        except KeyError as exc:
            raise ValueError(f"unknown_material:{kind.value}") from exc

    def kinds(self) -> tuple[ArtefactType, ...]:
        return tuple(self._specifications)

    def __contains__(self, kind: object) -> bool:
        """Whether ``kind`` is registered."""
        return kind in self._specifications
