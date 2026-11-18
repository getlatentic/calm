"""The revision note's programs over this backend's configured language model.

Tests may pass stand-ins through ``collaborators``.
"""

from calm.revision_note.domain.pipeline import (
    CURRENT_PIPELINE,
    ReviewPackPipeline,
)
from calm.revision_note.generate_base import GenerateBaseReviewPack
from calm.revision_note.personalise import PersonaliseReviewPack
from calm.revision_note.revision.finalise_pack import FinaliseReviewPack
from calm.revision_note.validation.structural import ReviewPackStructuralValidator
from calm_dspy.models.lm import build_dspy_lm
from calm_dspy.revision_note.programs import (
    SectionCollaborators,
    base_note_generator,
    finalise,
    learner_note_personaliser,
    section_collaborators,
)


def live_section_collaborators(
    pipeline: ReviewPackPipeline = CURRENT_PIPELINE,
) -> SectionCollaborators:
    """The live DSPy modules of one pipeline version, over the configured language model."""
    return section_collaborators(build_dspy_lm(), pipeline)


def build_base_review_pack_generator(
    collaborators: SectionCollaborators | None = None,
    *,
    validator: ReviewPackStructuralValidator | None = None,
) -> GenerateBaseReviewPack:
    """The class note's generator, over the configured model unless given collaborators."""
    return base_note_generator(collaborators or live_section_collaborators(), validator=validator)


def live_finalise(pipeline: ReviewPackPipeline) -> FinaliseReviewPack:
    """The checks and bounded repair of one pipeline version, over the configured model."""
    return finalise(live_section_collaborators(pipeline), None)


def build_review_pack_personaliser(
    collaborators: SectionCollaborators | None = None,
    *,
    validator: ReviewPackStructuralValidator | None = None,
) -> PersonaliseReviewPack:
    """A learner's note personaliser, over the configured model unless given collaborators."""
    return learner_note_personaliser(
        collaborators or live_section_collaborators(), validator=validator
    )
