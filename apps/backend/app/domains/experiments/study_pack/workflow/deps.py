"""Dependency wiring for study-pack operations and hypothesis experiments."""

from dataclasses import dataclass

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
from ..infrastructure.sqlalchemy_condition_run_transaction import (
    open_condition_run_transaction,
)
from ..request.h1.builder import H1StudyPackRequestBuilder
from ..request.h2.builder import H2StudyPackRequestBuilder
from ..validation.structural import StudyPackStructuralValidator
from .h1.condition_pack import GenerateConditionPack
from .h1.experiment import H1Experiment
from .h2.experiment import H2Experiment
from .h2.learner_conditions import GenerateLearnerConditions
from .h2.personalised_pack import PersonaliseLearnerPack
from .revision.finalise_pack import FinaliseStudyPack


@dataclass(frozen=True)
class StudyPackOperations:
    """H1 and H2 pack operations sharing explicit model-backed collaborators."""

    condition_packs: GenerateConditionPack
    learner_packs: PersonaliseLearnerPack


def build_study_pack_operations(
    *,
    generator: SectionGenerator,
    repairer: SectionRepairer,
    personaliser: SectionPersonaliser,
    critic: SectionCritic,
    h1_builder: H1StudyPackRequestBuilder | None = None,
    h2_builder: H2StudyPackRequestBuilder | None = None,
    validator: StudyPackStructuralValidator | None = None,
    reviser: SectionReviser | None = None,
) -> StudyPackOperations:
    """Wire explicit collaborators into the H1 and H2 workflow entrypoints."""
    finalise = FinaliseStudyPack(
        generator=generator,
        repairer=repairer,
        critic=critic,
        validator=validator,
        reviser=reviser,
    )
    return StudyPackOperations(
        condition_packs=GenerateConditionPack(
            generator=generator,
            finalise=finalise,
            request_builder=h1_builder,
        ),
        learner_packs=PersonaliseLearnerPack(
            personaliser=personaliser,
            finalise=finalise,
            request_builder=h2_builder,
        ),
    )


def build_live_study_pack_operations(
    *,
    reviser: SectionReviser | None = None,
    validator: StudyPackStructuralValidator | None = None,
) -> StudyPackOperations:
    """Build live entrypoints over one shared language model."""
    lm = build_dspy_lm()
    generator = GenerateSection(lm=lm)
    return build_study_pack_operations(
        generator=generator,
        repairer=RepairGeneratedSection(lm=lm),
        personaliser=PersonaliseSection(lm=lm),
        critic=CritiqueSections(lm=lm),
        validator=validator,
        reviser=reviser,
    )


def build_h1_experiment(
    operations: StudyPackOperations | None = None,
) -> H1Experiment:
    """Build the complete H1 experiment workflow."""
    components = operations or build_live_study_pack_operations()
    return H1Experiment(
        condition_packs=components.condition_packs,
        open_transaction=open_condition_run_transaction,
    )


def build_h2_experiment(
    operations: StudyPackOperations | None = None,
) -> H2Experiment:
    """Build the complete H2 experiment workflow."""
    components = operations or build_live_study_pack_operations()
    return H2Experiment(
        learners=GenerateLearnerConditions(components.learner_packs),
        open_transaction=open_condition_run_transaction,
    )
