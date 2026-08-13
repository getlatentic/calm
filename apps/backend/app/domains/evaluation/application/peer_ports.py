"""What evaluation reads from peer domains, stated as evaluation's own contracts.

Separate from ``ports.py``, which is evaluation's own persistence. These are
narrow on purpose: the surface is what a rater packet needs to resolve — the
pack behind a condition run, and the names behind learner ids — not the peer
repository in full.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Protocol

from sqlalchemy.ext.asyncio import AsyncSession

if TYPE_CHECKING:
    from app.domains.artefacts.core.infrastructure.models import Artefact, ArtefactPlan


class PackArtefactsPort(Protocol):
    """The generated packs a rater packet points at."""

    async def get_plan(self, db: AsyncSession, artefact_plan_id: str) -> ArtefactPlan | None: ...

    async def current_artefact_for_condition_run(
        self, db: AsyncSession, run_id: str
    ) -> Artefact | None: ...


class LearnerNamesPort(Protocol):
    """The learner names an assignment lane displays."""

    async def list_names_by_student_ids(
        self, db: AsyncSession, student_ids: set[str]
    ) -> dict[str, str | None]: ...


__all__ = ["LearnerNamesPort", "PackArtefactsPort"]
