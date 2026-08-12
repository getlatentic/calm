"""Condition and terminal outcomes produced by an H1 experiment."""

from dataclasses import dataclass

from app.domains.experiments.domain.types import ConditionCode

from ...conditions.profiles import ConditionProfile
from ..generated_pack import GeneratedStudyPack


@dataclass(frozen=True)
class H1ConditionOutcome:
    """The generated pack or failure belonging to one H1 condition."""

    code: ConditionCode
    profile: ConditionProfile
    result: GeneratedStudyPack | None = None
    error: str | None = None


@dataclass(frozen=True)
class H1ConditionFamilyResult:
    """All configured H1 outcomes plus the number of actual generations."""

    outcomes: list[H1ConditionOutcome]
    generation_count: int


@dataclass(frozen=True)
class ConditionFailure:
    """One expected condition-generation failure."""

    condition_code: ConditionCode
    message: str


@dataclass(frozen=True)
class H1Complete:
    """Every configured H1 condition was recorded successfully."""

    completed_conditions: tuple[ConditionCode, ...]


@dataclass(frozen=True)
class H1Partial:
    """H1 recorded both completed conditions and retryable failures."""

    completed_conditions: tuple[ConditionCode, ...]
    failed_conditions: tuple[ConditionFailure, ...]


H1Outcome = H1Complete | H1Partial


def experiment_outcome(result: H1ConditionFamilyResult) -> H1Outcome:
    """Summarise recorded H1 condition outcomes for the application caller."""
    completed = tuple(item.code for item in result.outcomes if item.result is not None)
    failures = tuple(
        ConditionFailure(
            condition_code=item.code,
            message=item.error or "generation failed",
        )
        for item in result.outcomes
        if item.error is not None
    )
    if failures:
        return H1Partial(completed_conditions=completed, failed_conditions=failures)
    return H1Complete(completed_conditions=completed)
