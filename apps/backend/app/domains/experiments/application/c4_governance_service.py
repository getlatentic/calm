"""C4 teacher-validation governance — the H1 C3->C4 review gate.

The June-5 settled design routes H2 personalisation through a teacher-validated
**C4** pack rather than the auto-approved **C3** pack. C4 is the classroom
teacher's gate: they review + edit the C3 base pack (via the pack revision loop)
and approve it. This service reads whether that approval has happened:

- **c4_pack_approved** — the readiness predicate H2 reads (the C4-ready signal).
- **approved_c4_base** — locate the approved C4 artefact and convert its manifest
  into the H2 base sections.

``_find_approved_c4_artefact`` owns the approved-C4 lookup across the
experiment's H1 executions.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain import ConditionCode, Hypothesis
from app.domains.experiments.infrastructure.models import (
    Experiment,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository

if TYPE_CHECKING:
    from app.domains.experiments.study_pack.requests import StudyPackSectionOutput


class C4GovernanceApplicationService:
    """Read the C4 teacher-validation gate (is the teacher's C4 base pack approved)."""

    def __init__(self, repository: ExperimentRepositoryPort | None = None) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()

    # C4 is the teacher's base-pack review + approval; there is no separate
    # decision-recording surface. The gate helpers below resolve whether the
    # teacher's C4 base pack has been approved (the C4-ready signal).

    async def c4_pack_approved(self, *, db: AsyncSession, experiment: Experiment) -> bool:
        """Whether the teacher has approved C4 — H2 personalisation's precondition."""
        return await self._find_approved_c4_artefact(db=db, experiment=experiment) is not None

    async def approved_c4_base(
        self, *, db: AsyncSession, experiment: Experiment
    ) -> tuple[list[StudyPackSectionOutput], str]:
        """Locate the approved C4 artefact and convert its manifest into H2 base sections.

        H2 personalisation builds on the **teacher-validated C4 pack** (June-5
        settled design), not the auto-approved C3 pack. Raises if no approved C4
        artefact exists yet — the C4 teacher gate is H2's readiness precondition.
        """
        from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (  # noqa: E501
            review_pack_manifest_to_sections,
        )
        from app.domains.artefacts.types.post_class_review_pack.schemas import (
            PostClassReviewPack,
        )

        artefact = await self._find_approved_c4_artefact(db=db, experiment=experiment)
        if artefact is not None:
            sections = review_pack_manifest_to_sections(
                PostClassReviewPack.model_validate(artefact.manifest)
            )
            if sections:
                return sections, f"c4-base:{artefact.artefact_id}"
        raise ExperimentApplicationError(409, "h2_requires_approved_c4_base")

    async def _find_approved_c4_artefact(
        self,
        *,
        db: AsyncSession,
        experiment: Experiment,
    ) -> Artefact | None:
        """Return the teacher-approved C4 artefact for this experiment, or None."""
        for execution in await self.repository.list_executions_for_experiment(db, experiment.id):
            if execution.hypothesis != Hypothesis.H1.value:
                continue
            for run in await self.repository.list_condition_runs(db, execution.id):
                if run.condition_code != ConditionCode.C4.value:
                    continue
                # Resolve the C4 run's current pack via the back-pointer; the
                # resolver already prefers the approved version when several exist.
                artefact = await self.repository.current_artefact_for_condition_run(
                    db, run.experiment_condition_run_id
                )
                if artefact is not None and artefact.review_status == ArtefactReviewStatus.APPROVED:
                    return artefact
        return None
