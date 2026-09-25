"""Study results described, for one lesson or across a study's lessons.

Part 1 is means by condition, Part 2 choices counted, and across lessons each objective is
also a data point.

Descriptive only: every rater and draw pooled. The study's tests are the thesis's business,
not this view's.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass


@dataclass(frozen=True)
class ConditionMean:
    """Part 1: one criterion's mean score for one condition's notes."""

    condition: str
    criterion_id: str
    mean: float
    n: int


@dataclass(frozen=True)
class ChoiceCount:
    """Part 2: how often one criterion's comparison came out one way."""

    criterion_id: str
    #: P1, P0, or ``neither``.
    favoured: str
    #: ``clearly`` or ``slightly``; none when neither note was favoured.
    strength: str | None
    count: int


@dataclass(frozen=True)
class LessonResults:
    part_1: list[ConditionMean]
    part_2: list[ChoiceCount]


@dataclass(frozen=True)
class ObjectiveMean:
    """One lesson objective's mean score for one condition, over every rater, draw and criterion."""

    lesson: str
    objective_id: str
    objective_text: str | None
    condition: str
    mean: float
    n: int


@dataclass(frozen=True)
class StudyResults:
    """A study's ratings described across its lessons, and each objective as a data point."""

    part_1: list[ConditionMean]
    objectives: list[ObjectiveMean]
    part_2: list[ChoiceCount]


def objective_means(
    scores: Iterable[tuple[str, str, str, int]], texts: dict[str, str]
) -> list[ObjectiveMean]:
    """Each (lesson, objective, condition)'s mean over its rows of those three and a score."""
    totals: dict[tuple[str, str, str], list[int]] = defaultdict(list)
    for lesson, objective_id, condition, score in scores:
        totals[(lesson, objective_id, condition)].append(score)
    return [
        ObjectiveMean(
            lesson,
            objective_id,
            texts.get(objective_id),
            condition,
            sum(values) / len(values),
            len(values),
        )
        for (lesson, objective_id, condition), values in sorted(totals.items())
    ]


def part_1_means(scores: Iterable[tuple[str, str, int]]) -> list[ConditionMean]:
    """Each (condition, criterion)'s mean over its ``(condition, criterion, score)`` rows."""
    totals: dict[tuple[str, str], list[int]] = defaultdict(list)
    for condition, criterion_id, score in scores:
        totals[(condition, criterion_id)].append(score)
    return [
        ConditionMean(condition, criterion_id, sum(values) / len(values), len(values))
        for (condition, criterion_id), values in sorted(totals.items())
    ]


def _strength(choice: str) -> str | None:
    for strength in ("clearly", "slightly"):
        if strength in choice.lower():
            return strength
    return None


def part_2_counts(judgements: Iterable[tuple[str, str, str]]) -> list[ChoiceCount]:
    """Each criterion's ``(criterion, choice, favoured)`` judgements, counted by outcome."""
    counts = Counter(
        (criterion_id, favoured, _strength(choice) if favoured != "neither" else None)
        for criterion_id, choice, favoured in judgements
    )
    return [
        ChoiceCount(criterion_id, favoured, strength, count)
        for (criterion_id, favoured, strength), count in sorted(
            counts.items(), key=lambda item: (item[0][0], item[0][1], item[0][2] or "")
        )
    ]
