"""A kind of material is a registered specification, and the revision pack is one."""

from __future__ import annotations

import pytest

from app.domains.artefacts.core.domain.registry import MaterialRegistry
from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.materials import MATERIALS
from app.domains.artefacts.types.post_class_review_pack.application.request.artefact import (
    revision_pack_spec,
)
from app.domains.artefacts.types.post_class_review_pack.domain.specification import REVISION_PACK

CLASS = frozenset({ArtefactScope.CLASS_LEVEL})
BOTH = frozenset({ArtefactScope.CLASS_LEVEL, ArtefactScope.LEARNER_LEVEL})


def _spec(**overrides: object) -> MaterialSpecification:
    fields: dict[str, object] = {
        "kind": ArtefactType.LESSON_NOTE,
        "material": "a lesson note",
        "audience": "{reader}",
        "levels": CLASS,
        "structure": ("steps",),
        "requirements": ("stay on the objective",),
    }
    fields.update(overrides)
    return MaterialSpecification(**fields)  # type: ignore[arg-type]


def test_the_revision_pack_is_registered() -> None:
    assert MATERIALS.specification(ArtefactType.POST_CLASS_REVIEW_PACK) is REVISION_PACK


def test_the_generator_brief_is_read_from_the_registered_specification() -> None:
    brief = revision_pack_spec("JSS1")

    assert brief.artefact == REVISION_PACK.material
    assert brief.requirements == list(REVISION_PACK.requirements)
    assert brief.audience == (
        "a junior secondary student aged about 11-13 who sat in this lesson "
        "and is revising alone at home"
    )


def test_a_learner_level_material_declares_what_adaptation_may_change() -> None:
    with pytest.raises(ValueError, match="must declare what adaptation may change"):
        _spec(levels=BOTH)


def test_a_class_level_material_declares_nothing_adaptable() -> None:
    with pytest.raises(ValueError, match="only a learner-level material is adapted"):
        _spec(adaptable=("difficulty",))


def test_a_material_is_produced_at_some_level() -> None:
    with pytest.raises(ValueError, match="produced at some level"):
        _spec(levels=frozenset())


def test_a_kind_registers_once_and_an_unknown_kind_is_refused() -> None:
    registry = MaterialRegistry([_spec()])

    with pytest.raises(ValueError, match="material_already_registered:lesson_note"):
        registry.register(_spec())
    with pytest.raises(ValueError, match="unknown_material:post_class_review_pack"):
        registry.specification(ArtefactType.POST_CLASS_REVIEW_PACK)
    assert registry.kinds() == (ArtefactType.LESSON_NOTE,)
    assert ArtefactType.LESSON_NOTE in registry


def test_the_listing_route_reports_every_registered_kind_with_its_specification() -> None:
    import asyncio

    from fastapi.routing import APIRoute

    from app.domains.artefacts.core.api.materials import list_materials
    from app.main import app

    assert "/artefacts/materials" in {r.path for r in app.routes if isinstance(r, APIRoute)}
    listed = asyncio.run(list_materials(_actor=None))  # type: ignore[arg-type]

    assert [item.kind for item in listed] == list(MATERIALS.kinds())
    pack = listed[0]
    assert pack.levels == [ArtefactScope.CLASS_LEVEL, ArtefactScope.LEARNER_LEVEL]
    assert pack.adaptable == list(REVISION_PACK.adaptable)
    assert pack.requirements == list(REVISION_PACK.requirements)
