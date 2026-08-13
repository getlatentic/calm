"""The rater-visible artefact a completed condition run materialises.

Experiments records the run; the artefacts domain owns what a review pack looks
like on disk and in the database. Stating that as a port here keeps the
dependency one-way: artefacts already reads this domain's pack schemas, so the
builder living on this side would close a cycle.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from app.domains.experiments.infrastructure.models import ExperimentConditionRun

    from .records import CompletedConditionRun


class ConditionRunArtefacts(Protocol):
    """Materialise the review pack a completed condition run produced."""

    def stage(
        self,
        *,
        condition_run: ExperimentConditionRun,
        record: CompletedConditionRun,
    ) -> None:
        """Stage the artefact linked to this run; the store's commit persists it.

        Bound to the same session as the run it links to, so there is no session
        to pass and no way to stage the pair across two.
        """
        ...
