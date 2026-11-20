"""How a class's learners are listed: those who need the most help first, or by name."""

from __future__ import annotations

from collections.abc import Sequence
from enum import Enum
from typing import Protocol, TypeVar

from calm.learners.state import ObjectiveBand

# Greatest need first; a learner with no test yet comes after every band.
BAND_ORDER: tuple[ObjectiveBand, ...] = ("remediate", "reinforce", "extend")


class LearnerOrder(str, Enum):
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
