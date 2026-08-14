"""Compose review-pack generation from model-backed collaborators.

This is the only product module naming both live DSPy modules and the application
operations that use them. Tests may pass stand-ins through ``collaborators``.
"""

from dataclasses import dataclass

from app.domains.artefacts.types.post_class_review_pack.application.generate_base import (
    GenerateBaseReviewPack,
)
from app.domains.artefacts.types.post_class_review_pack.application.personalise import (
    PersonaliseReviewPack,
)
from app.domains.artefacts.types.post_class_review_pack.application.revision.finalise_pack import (
    FinaliseReviewPack,
)
from app.domains.artefacts.types.post_class_review_pack.application.section_generation import (
    SectionCritic,
    SectionGenerator,
    SectionPersonaliser,
    SectionRepairer,
    SectionReviser,
)
from app.domains.artefacts.types.post_class_review_pack.application.validation.structural import (
    ReviewPackStructuralValidator,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.critique_sections import (  # noqa: E501
    CritiqueSections,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.generate_section import (  # noqa: E501
    GenerateSection,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.personalise_section import (  # noqa: E501
    PersonaliseSection,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.repair_section import (
    RepairGeneratedSection,
)
from app.infra.dspy_lm import build_dspy_lm


@dataclass(frozen=True)
class SectionCollaborators:
    """Every model-backed seam a review pack is written through."""

    generator: SectionGenerator
    repairer: SectionRepairer
    personaliser: SectionPersonaliser
    critic: SectionCritic
    reviser: SectionReviser | None = None


def live_section_collaborators() -> SectionCollaborators:
    """The live DSPy modules, over one language model."""
    lm = build_dspy_lm()
    return SectionCollaborators(
        generator=GenerateSection(lm=lm),
        repairer=RepairGeneratedSection(lm=lm),
        personaliser=PersonaliseSection(lm=lm),
        critic=CritiqueSections(lm=lm),
    )


def build_base_review_pack_generator(
    collaborators: SectionCollaborators | None = None,
    *,
    validator: ReviewPackStructuralValidator | None = None,
) -> GenerateBaseReviewPack:
    """Build the live base review-pack generator."""
    collaborators = collaborators or live_section_collaborators()
    return GenerateBaseReviewPack(
        generator=collaborators.generator,
        finalise=_finalise(collaborators, validator),
    )


def build_review_pack_personaliser(
    collaborators: SectionCollaborators | None = None,
    *,
    validator: ReviewPackStructuralValidator | None = None,
) -> PersonaliseReviewPack:
    """Build the live review-pack personaliser."""
    collaborators = collaborators or live_section_collaborators()
    return PersonaliseReviewPack(
        personaliser=collaborators.personaliser,
        finalise=_finalise(collaborators, validator),
    )


def _finalise(
    collaborators: SectionCollaborators,
    validator: ReviewPackStructuralValidator | None,
) -> FinaliseReviewPack:
    """Build validation and revision shared by base and personalised packs."""
    return FinaliseReviewPack(
        generator=collaborators.generator,
        repairer=collaborators.repairer,
        critic=collaborators.critic,
        validator=validator,
        reviser=collaborators.reviser,
    )
