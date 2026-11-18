"""The revision note's DSPy programs, put together over one given language model.

The class note is generated section by section, checked, and repaired within bounds; a
learner's note is the class note adapted section by section. A host passes its model; the
study's harness and the app compose them the same way.
"""

from dataclasses import dataclass

import dspy
from calm.revision_note.domain.pipeline import (
    CURRENT_PIPELINE,
    ReviewPackPipeline,
)
from calm.revision_note.generate_base import (
    GenerateBaseReviewPack,
)
from calm.revision_note.personalise import (
    PersonaliseReviewPack,
)
from calm.revision_note.request.base.builder import (
    BaseReviewPackRequestBuilder,
)
from calm.revision_note.revision.finalise_pack import (
    FinaliseReviewPack,
)
from calm.revision_note.section_generation import (
    SectionCritic,
    SectionGenerator,
    SectionPersonaliser,
    SectionRepairer,
    SectionReviser,
)
from calm.revision_note.validation.structural import (
    ReviewPackStructuralValidator,
)

from calm_dspy.revision_note.compose_section import (  # noqa: E501
    ComposeSection,
)
from calm_dspy.revision_note.critique_sections import (  # noqa: E501
    CritiqueSections,
)
from calm_dspy.revision_note.personalise_section import (  # noqa: E501
    PersonaliseSection,
)
from calm_dspy.revision_note.repair_section import (
    RepairGeneratedSection,
)


@dataclass(frozen=True)
class SectionCollaborators:
    """Every model-backed seam a review pack is written through."""

    generator: SectionGenerator
    repairer: SectionRepairer
    personaliser: SectionPersonaliser
    critic: SectionCritic
    reviser: SectionReviser | None = None


def section_collaborators(
    lm: dspy.BaseLM, pipeline: ReviewPackPipeline = CURRENT_PIPELINE
) -> SectionCollaborators:
    """The DSPy modules production runs, over one given language model.

    The served-prompt snapshots build through here with a recording model, so they
    capture the call production would make rather than a reconstruction of it.
    """
    return SectionCollaborators(
        # ComposeSection over ReActV2, matching the harness the H1 evaluation judged:
        # 72 packs, 144 judgments and all four rendering fixes were verified on it, and
        # nothing in the bake-off separates it from GenerateSection on quality. Deploying
        # the other one would leave the whole evidence base describing a system that does
        # not ship.
        generator=ComposeSection(
            lm=lm, contract_mode="leveled", loop=dspy.ReActV2, pipeline=pipeline
        ),
        repairer=RepairGeneratedSection(lm=lm, pipeline=pipeline),
        personaliser=PersonaliseSection(lm=lm),
        critic=CritiqueSections(lm=lm, pipeline=pipeline),
    )


def base_note_generator(
    collaborators: SectionCollaborators,
    *,
    validator: ReviewPackStructuralValidator | None = None,
) -> GenerateBaseReviewPack:
    """The class revision note's generator over the given collaborators."""
    return GenerateBaseReviewPack(
        request_builder=class_note_requests(),
        generator=collaborators.generator,
        finalise=finalise(collaborators, validator),
    )


def class_note_requests() -> BaseReviewPackRequestBuilder:
    """How a class revision note's request is built when the pipeline writes or checks it."""
    # The teacher's drawings travel as their source, as they did for the rated notes.
    return BaseReviewPackRequestBuilder(figures="source")


def learner_note_personaliser(
    collaborators: SectionCollaborators,
    *,
    validator: ReviewPackStructuralValidator | None = None,
) -> PersonaliseReviewPack:
    """A learner's revision note, adapted from the class note over the given collaborators."""
    return PersonaliseReviewPack(
        personaliser=collaborators.personaliser,
        finalise=finalise(collaborators, validator),
    )


def finalise(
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
