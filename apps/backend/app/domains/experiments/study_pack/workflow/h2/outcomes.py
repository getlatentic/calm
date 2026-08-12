"""The packs each H2 learner ended up with, and the outcome that follows."""

from dataclasses import dataclass

from app.domains.experiments.domain.types import ConditionCode

from ..generated_pack import GeneratedStudyPack

LearnerPacks = dict[ConditionCode, GeneratedStudyPack]


@dataclass(frozen=True)
class H2Complete:
    """P0/P1 were recorded for every selected focal learner."""

    completed_learners: tuple[str, ...]
    completed_conditions: tuple[ConditionCode, ...]
