"""Compose the study-pack workflows from their model-backed collaborators.

The composition root for conditioned generation: the only place naming both a
live DSPy module and the workflow that runs it. Pass ``collaborators`` to run the
same workflow over stand-ins; omit it and every builder reaches for the live
language model.
"""

from dataclasses import dataclass

from app.domains.experiments.infrastructure.sqlalchemy_experiment_store import (
    open_experiment_store,
)
from app.infra.dspy_lm import build_dspy_lm

from ..generation.critique_sections import CritiqueSections
from ..generation.generate_section import GenerateSection
from ..generation.personalise_section import PersonaliseSection
from ..generation.ports import (
    SectionCritic,
    SectionGenerator,
    SectionPersonaliser,
    SectionRepairer,
    SectionReviser,
)
from ..generation.repair_section import RepairGeneratedSection
from ..validation.structural import StudyPackStructuralValidator
from .h1.condition_pack import GenerateConditionPack
from .h1.experiment import H1Experiment
from .h2.experiment import H2Experiment
from .h2.personalised_pack import PersonaliseLearnerPack
from .revision.finalise_pack import FinaliseStudyPack


@dataclass(frozen=True)
class SectionCollaborators:
    """Every model-backed seam a study pack is written through."""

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


def build_condition_pack_generator(
    collaborators: SectionCollaborators | None = None,
    *,
    validator: StudyPackStructuralValidator | None = None,
) -> GenerateConditionPack:
    """What writes one H1 condition's pack."""
    collaborators = collaborators or live_section_collaborators()
    return GenerateConditionPack(
        generator=collaborators.generator,
        finalise=_finalise(collaborators, validator),
    )


def build_learner_pack_personaliser(
    collaborators: SectionCollaborators | None = None,
    *,
    validator: StudyPackStructuralValidator | None = None,
) -> PersonaliseLearnerPack:
    """What adapts one approved pack to one focal learner."""
    collaborators = collaborators or live_section_collaborators()
    return PersonaliseLearnerPack(
        personaliser=collaborators.personaliser,
        finalise=_finalise(collaborators, validator),
    )


def build_h1_experiment() -> H1Experiment:
    """The live H1 experiment: model-written conditions, database-backed records."""
    return H1Experiment(
        generator=build_condition_pack_generator(),
        open_store=open_experiment_store,
    )


def build_h2_experiment() -> H2Experiment:
    """The live H2 experiment: model-personalised learners, database-backed records."""
    return H2Experiment(
        personaliser=build_learner_pack_personaliser(),
        open_store=open_experiment_store,
    )


def _finalise(
    collaborators: SectionCollaborators,
    validator: StudyPackStructuralValidator | None,
) -> FinaliseStudyPack:
    """Validate-and-revise, shared by both hypotheses' generation paths."""
    return FinaliseStudyPack(
        generator=collaborators.generator,
        repairer=collaborators.repairer,
        critic=collaborators.critic,
        validator=validator,
        reviser=collaborators.reviser,
    )
