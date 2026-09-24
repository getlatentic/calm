"""What a kind of material is: the framework's specification Σ = ⟨α, β, γ, F, R, D⟩.

A kind is described here and generated elsewhere. Every field is data, so what a kind
promises can be read, listed and compared without running its generator.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.shared.json_types import JsonObject


class ArtefactSpec(BaseModel):
    """What is being produced, for whom, under which requirements — as a generator reads it.

    For the revision pack it is identical across every condition: the conditions differ in
    what they are told about the lesson, never in what they are asked to write.
    """

    model_config = ConfigDict(extra="forbid")

    artefact: str
    audience: str
    requirements: list[str] = Field(default_factory=list)


@dataclass(frozen=True)
class MaterialSpecification:
    """One kind of material, fixed before any of it is generated.

    ``audience`` may name the reader through ``{reader}``, filled from the lesson's grade
    when a request is built. ``adaptable`` empty means the kind is never adapted to a
    learner, and then ``levels`` must be class level only.
    """

    kind: ArtefactType
    #: Which stored revision of this kind's specification this is. Every artefact records
    #: the revision it was generated against.
    revision: int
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

    @classmethod
    def from_record(cls, record: Mapping[str, Any]) -> MaterialSpecification:
        """Read a stored specification: a database row or a seed-file entry."""
        return cls(
            kind=ArtefactType(record["kind"]),
            revision=int(record["revision"]),
            material=str(record["material"]),
            audience=str(record["audience"]),
            levels=frozenset(ArtefactScope(level) for level in record["levels"]),
            structure=tuple(record["structure"]),
            requirements=tuple(record["requirements"]),
            adaptable=tuple(record.get("adaptable") or ()),
        )

    def to_record(self) -> dict[str, Any]:
        """The specification as it is stored."""
        return {
            "kind": self.kind.value,
            "revision": self.revision,
            "material": self.material,
            "audience": self.audience,
            "levels": sorted(level.value for level in self.levels),
            "structure": list(self.structure),
            "requirements": list(self.requirements),
            "adaptable": list(self.adaptable),
        }

    def audience_for(self, reader: str) -> str:
        """β with the reader named."""
        return self.audience.format(reader=reader)

    def brief(self, reader: str) -> ArtefactSpec:
        """The part of the specification a generator is told: α, β and R."""
        return ArtefactSpec(
            artefact=self.material,
            audience=self.audience_for(reader),
            requirements=list(self.requirements),
        )


def specification_ref(specification: MaterialSpecification) -> JsonObject:
    """What an artefact records about the specification it was generated against."""
    return {
        "specification": {
            "kind": specification.kind.value,
            "revision": specification.revision,
        }
    }
