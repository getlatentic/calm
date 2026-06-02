from typing import cast

import pytest

from app.domains.artefacts.core.domain.definitions import (
    AdaptiveArtefactDefinition,
    AuthoredArtefactDefinition,
    ErasedArtefactBuilder,
)
from app.domains.artefacts.core.domain.registry import (
    ArtefactTypeRegistry,
)
from app.domains.artefacts.core.domain.types import ArtefactType


class _StubBuilder:
    """Minimal stand-in for an artefact builder — the registry tests only need an
    object identity to resolve, not real build behaviour."""


def test_artefact_registry_registers_and_resolves_builder() -> None:
    registry = ArtefactTypeRegistry()
    builder = _StubBuilder()

    registry.register(
        AdaptiveArtefactDefinition(
            artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK,
            lifecycle_owner="artefacts.types.post_class_review_pack",
            drafting_owner="artefacts.types.post_class_review_pack",
            builder=cast(ErasedArtefactBuilder, builder),
        )
    )

    assert registry.builder_for(ArtefactType.POST_CLASS_REVIEW_PACK) is builder
    assert (
        registry.definition_for(ArtefactType.POST_CLASS_REVIEW_PACK).artefact_type
        is ArtefactType.POST_CLASS_REVIEW_PACK
    )


def test_artefact_registry_tracks_authored_types_without_builders() -> None:
    registry = ArtefactTypeRegistry()
    registry.register(
        AuthoredArtefactDefinition(
            artefact_type=ArtefactType.LESSON_PLAN,
            lifecycle_owner="artefacts.types.lesson_plan",
            drafting_owner="artefacts.types.lesson_plan.drafting",
        )
    )

    definition = registry.definition_for(ArtefactType.LESSON_PLAN)

    assert definition.artefact_type is ArtefactType.LESSON_PLAN
    with pytest.raises(ValueError, match="artefact_type_has_no_builder"):
        registry.builder_for(ArtefactType.LESSON_PLAN)


def test_artefact_registry_rejects_unknown_kind() -> None:
    registry = ArtefactTypeRegistry()
    registry.register(
        AuthoredArtefactDefinition(
            artefact_type=ArtefactType.LESSON_PLAN,
            lifecycle_owner="artefacts.types.lesson_plan",
            drafting_owner="artefacts.types.lesson_plan.drafting",
        )
    )

    with pytest.raises(ValueError, match="unknown_artefact_type"):
        registry.definition_for(cast(ArtefactType, "feedback"))
