"""A class is listed with the learners who need the most help first, or by name."""

from __future__ import annotations

from dataclasses import dataclass

from calm.learners.state import ObjectiveBand

from app.domains.teaching.domain.class_order import LearnerOrder, arranged


@dataclass(frozen=True)
class _Test:
    band: ObjectiveBand


@dataclass(frozen=True)
class _Learner:
    full_name: str
    last_test: _Test | None = None


def _names(learners: list[_Learner]) -> list[str]:
    return [learner.full_name for learner in learners]


def _learner(name: str, band: ObjectiveBand | None = None) -> _Learner:
    return _Learner(name, _Test(band) if band else None)


def test_those_needing_most_help_come_first_then_those_with_no_test() -> None:
    learners = [
        _learner("Kelechi N."),
        _learner("Chinedu E.", "extend"),
        _learner("Ibrahim S.", "reinforce"),
        _learner("Adaeze O.", "remediate"),
    ]

    assert _names(arranged(learners)) == ["Adaeze O.", "Ibrahim S.", "Chinedu E.", "Kelechi N."]


def test_a_band_is_ordered_by_name() -> None:
    learners = [_learner("Funmilayo A.", "remediate"), _learner("Adaeze O.", "remediate")]

    assert _names(arranged(learners)) == ["Adaeze O.", "Funmilayo A."]


def test_the_search_ignores_case_and_spaces_around_it() -> None:
    learners = [_learner("Adaeze O."), _learner("Chinedu E.")]

    assert _names(arranged(learners, search="  CHIN ")) == ["Chinedu E."]


def test_by_name_when_asked() -> None:
    learners = [_learner("Kelechi N."), _learner("Chinedu E.", "extend"), _learner("Adaeze O.")]

    assert _names(arranged(learners, order=LearnerOrder.NAME)) == [
        "Adaeze O.",
        "Chinedu E.",
        "Kelechi N.",
    ]
