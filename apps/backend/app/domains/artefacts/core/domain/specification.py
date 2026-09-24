"""What a kind of material is: the framework's specification Σ = ⟨α, β, γ, F, R, D⟩.

A kind is described here and generated elsewhere. Every field is data, so what a kind
promises can be read, listed and compared without running its generator.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType


@dataclass(frozen=True)
class MaterialSpecification:
    """One kind of material, fixed before any of it is generated.

    ``audience`` may name the reader through ``{reader}``, filled from the lesson's grade
    when a request is built. ``adaptable`` empty means the kind is never adapted to a
    learner, and then ``levels`` must be class level only.
    """

    kind: ArtefactType
    #: α — the kind of material, as the generator is told it.
    material: str
    #: β — who reads it.
    audience: str
    #: γ — the levels it is produced at.
    levels: frozenset[ArtefactScope]
    #: F — its parts, in order.
    structure: tuple[str, ...]
    #: R — the requirements every instance must satisfy.
    requirements: tuple[str, ...]
    #: D — the only dimensions adaptation may change.
    adaptable: tuple[str, ...] = ()

    def __post_init__(self) -> None:
        """Refuse a specification whose levels and adaptable dimensions disagree."""
        if not self.levels:
            raise ValueError(f"{self.kind.value}: a material is produced at some level")
        if ArtefactScope.LEARNER_LEVEL in self.levels and not self.adaptable:
            raise ValueError(
                f"{self.kind.value}: a learner-level material must declare "
                "what adaptation may change"
            )
        if self.adaptable and ArtefactScope.LEARNER_LEVEL not in self.levels:
            raise ValueError(f"{self.kind.value}: only a learner-level material is adapted")

    def audience_for(self, reader: str) -> str:
        """β with the reader named."""
        return self.audience.format(reader=reader)
