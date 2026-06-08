"""C4 teacher-validation governance — the H1 C3->C4 review gate.

The June-5 settled design routes H2 personalisation through a teacher-validated
**C4** pack rather than the auto-approved **C3** pack. This service owns that
governance lifecycle as one cohesive concern, separate from experiment CRUD,
execution lifecycle, and packet-export:

- **record_c4_governance_decision** — persist the decision *and* apply the
  artefact-review side-effect on the C4 artefact (approve / reject).
- **c4_governance_summary** — aggregate the recorded decisions for the dashboard
  (approval rate, regeneration rate, mean review time, …).
- **c4_pack_approved** — the readiness predicate H2 reads.
- **approved_c4_base** — locate the approved C4 artefact and convert its manifest
  into the H2 base sections.

The two internal helpers ``_find_approved_c4_artefact`` and ``_h1_c3_c4_runs``
own the C3/C4 lookups across an experiment's H1 executions.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.application.result_schemas import C4GovernanceSummary
from app.domains.experiments.domain import ConditionCode, Hypothesis
from app.domains.experiments.infrastructure.models import (
    C4GovernanceDecision,
    Experiment,
    ExperimentConditionRun,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.ids import PublicIdPrefix, new_public_id

if TYPE_CHECKING:
    from app.domains.experiments.study_pack.requests import StudyPackSectionOutput


class C4GovernanceApplicationService:
    """Own the C4 teacher-validation gate end-to-end (record, summarise, gate, recover)."""

    def __init__(self, repository: ExperimentRepositoryPort | None = None) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()

    async def record_c4_governance_decision(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        teacher_decision: str,
        issue_category: str | None = None,
        teacher_comment: str | None = None,
        regeneration_count: int = 0,
        changed: bool = False,
        review_time_seconds: int | None = None,
        decided_by: str | None = None,
    ) -> C4GovernanceDecision:
        """Record a teacher's C4 governance decision and drive the C4 teacher gate.

        The decision IS the C4 review gate: ``accepted`` approves the C4 artefact
        (unblocking H2), ``rejected`` rejects it. The structured record is kept as
        descriptive governance evidence, separate from the H1 rater score.
        """
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        c3_run, c4_run = await self._h1_c3_c4_runs(db=db, experiment=experiment)
        # Resolve each run's pack via the back-pointer (one query for both runs).
        run_ids = [
            r.experiment_condition_run_id for r in (c3_run, c4_run) if r is not None
        ]
        packs = await self.repository.current_artefacts_by_condition_run(db, run_ids)
        c3_pack = packs.get(c3_run.experiment_condition_run_id) if c3_run is not None else None
        c4_pack = packs.get(c4_run.experiment_condition_run_id) if c4_run is not None else None
        c4_pack_id = c4_pack.artefact_id if c4_pack is not None else None
        decision = C4GovernanceDecision(
            decision_id=new_public_id(PublicIdPrefix.C4_GOVERNANCE_DECISION),
            experiment_db_id=experiment.id,
            experiment_condition_run_id=(
                c4_run.experiment_condition_run_id if c4_run is not None else None
            ),
            lesson_id=experiment.plan_version_id,
            c3_pack_id=c3_pack.artefact_id if c3_pack is not None else None,
            final_pack_id=c4_pack_id,
            teacher_decision=teacher_decision,
            regeneration_count=regeneration_count,
            issue_category=issue_category,
            teacher_comment=teacher_comment,
            changed=changed,
            review_time_seconds=review_time_seconds,
            decided_by=decided_by,
        )
        saved = await self.repository.save_c4_governance_decision(db, decision)
        if c4_pack_id is not None:
            if teacher_decision in ("accepted", "accepted_after_regeneration"):
                await self.repository.set_artefact_review_status(
                    db,
                    artefact_id=c4_pack_id,
                    review_status=ArtefactReviewStatus.APPROVED,
                    reviewed_by=decided_by,
                )
            elif teacher_decision == "rejected":
                await self.repository.set_artefact_review_status(
                    db,
                    artefact_id=c4_pack_id,
                    review_status=ArtefactReviewStatus.REJECTED,
                    reviewed_by=decided_by,
                )
        return saved

    async def c4_governance_summary(
        self, *, db: AsyncSession, experiment_id: str
    ) -> C4GovernanceSummary:
        """Aggregate the recorded decisions into the dashboard summary (descriptive)."""
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        decisions = await self.repository.list_c4_governance_decisions(
            db, experiment_db_ids=[experiment.id]
        )
        total = len(decisions)
        by_decision: dict[str, int] = {}
        by_issue: dict[str, int] = {}
        for decision in decisions:
            by_decision[decision.teacher_decision] = (
                by_decision.get(decision.teacher_decision, 0) + 1
            )
            if decision.issue_category:
                by_issue[decision.issue_category] = by_issue.get(decision.issue_category, 0) + 1
        accepted = by_decision.get("accepted", 0) + by_decision.get(
            "accepted_after_regeneration", 0
        )
        review_times = [
            d.review_time_seconds for d in decisions if d.review_time_seconds is not None
        ]
        changed_count = sum(1 for d in decisions if d.changed)
        summary = {
            "experiment_id": experiment.experiment_id,
            "total": total,
            "by_decision": by_decision,
            "by_issue_category": by_issue,
            "approval_rate": (accepted / total) if total else 0.0,
            "regeneration_requested_rate": (by_decision.get("regenerate", 0) / total)
            if total
            else 0.0,
            "rejection_rate": (by_decision.get("rejected", 0) / total) if total else 0.0,
            "total_regenerations": sum(d.regeneration_count for d in decisions),
            "changed_count": changed_count,
            "unchanged_count": total - changed_count,
            "mean_review_time_seconds": (
                sum(review_times) / len(review_times) if review_times else None
            ),
            "decisions": [
                {
                    "decision_id": d.decision_id,
                    "teacher_decision": d.teacher_decision,
                    "issue_category": d.issue_category,
                    "regeneration_count": d.regeneration_count,
                    "changed": d.changed,
                    "review_time_seconds": d.review_time_seconds,
                    "teacher_comment": d.teacher_comment,
                    "decided_by": d.decided_by,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                }
                for d in decisions
            ],
        }
        return C4GovernanceSummary.model_validate(summary)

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

    async def _h1_c3_c4_runs(
        self, *, db: AsyncSession, experiment: Experiment
    ) -> tuple[ExperimentConditionRun | None, ExperimentConditionRun | None]:
        """Return the latest C3 + C4 condition runs for the experiment's H1 execution(s)."""
        c3_run: ExperimentConditionRun | None = None
        c4_run: ExperimentConditionRun | None = None
        for execution in await self.repository.list_executions_for_experiment(db, experiment.id):
            if execution.hypothesis != Hypothesis.H1.value:
                continue
            for run in await self.repository.list_condition_runs(db, execution.id):
                if run.condition_code == ConditionCode.C3.value:
                    c3_run = run
                elif run.condition_code == ConditionCode.C4.value:
                    c4_run = run
        return c3_run, c4_run
