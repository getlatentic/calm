"""How a class's learners are listed: those who need the most help first, or by name."""

from __future__ import annotations

from collections.abc import Sequence
from enum import StrEnum
from typing import Literal, Protocol, TypeVar

from calm.learners.state import ObjectiveBand

# Greatest need first; a learner with no test yet comes after every band.
BAND_ORDER: tuple[ObjectiveBand, ...] = ("remediate", "reinforce", "extend")


#: A learner's standing on the list: their latest test's band, or not tested yet.
Standing = Literal["remediate", "reinforce", "extend", "untested"]
STANDINGS: tuple[Standing, ...] = ("remediate", "reinforce", "extend", "untested")


class LearnerOrder(StrEnum):
    ATTENTION = "attention"
    NAME = "name"


class _Test(Protocol):
    @property
    def band(self) -> ObjectiveBand: ...


class _Learner(Protocol):
    @property
    def full_name(self) -> str: ...

    @property
    def last_test(self) -> _Test | None: ...


Learner = TypeVar("Learner", bound=_Learner)


def arranged(
    learners: Sequence[Learner], *, search: str = "", order: LearnerOrder = LearnerOrder.ATTENTION
) -> list[Learner]:
    """The learners whose name holds ``search``, in ``order``."""
    wanted = search.strip().lower()
    found = [learner for learner in learners if wanted in learner.full_name.lower()]
    if order is LearnerOrder.NAME:
        return sorted(found, key=lambda learner: learner.full_name.lower())
    return sorted(found, key=lambda learner: (_need(learner), learner.full_name.lower()))


def _need(learner: _Learner) -> int:
    return BAND_ORDER.index(learner.last_test.band) if learner.last_test else len(BAND_ORDER)


class _Reviewed(_Learner, Protocol):
    @property
    def notes_to_review(self) -> int: ...


Reviewed = TypeVar("Reviewed", bound=_Reviewed)


def standing(learner: _Learner) -> Standing:
    return learner.last_test.band if learner.last_test else "untested"


def by_standing(learners: Sequence[_Learner]) -> dict[str, int]:
    """How many learners stand in each band, and how many have no test yet."""
    counts: dict[str, int] = dict.fromkeys(STANDINGS, 0)
    for learner in learners:
        counts[standing(learner)] += 1
    return counts


def kept(
    learners: Sequence[Reviewed], *, only: Standing | None = None, to_review: bool = False
) -> list[Reviewed]:
    """The learners in one standing, or with notes waiting for the teacher; all when neither."""
    return [
        learner
        for learner in learners
        if (only is None or standing(learner) == only)
        and (not to_review or learner.notes_to_review > 0)
    ]
