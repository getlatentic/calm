"""Learner and terminal outcomes produced by an H2 experiment."""

from dataclasses import dataclass

from app.domains.experiments.domain.types import ConditionCode

from ..generated_pack import GeneratedStudyPack
from .execution import H2LearnerContext


@dataclass(frozen=True)
class H2LearnerResult:
    """P0/P1 outcomes for one focal learner."""

    results: dict[ConditionCode, GeneratedStudyPack]


@dataclass(frozen=True)
class H2LearnerOutcome:
    """One learner and the P0/P1 results produced for that learner."""

    learner: H2LearnerContext
    result: H2LearnerResult


@dataclass(frozen=True)
class H2Complete:
    """P0/P1 were recorded for every selected focal learner."""

    completed_learners: tuple[str, ...]
    completed_conditions: tuple[ConditionCode, ...]
