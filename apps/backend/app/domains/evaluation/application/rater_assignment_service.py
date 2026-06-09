"""Rater assignment service (Phase H of the RBAC redesign).

Binds a rater to a unit of work in an experiment, with the protocol's
distribution caps enforced atomically:

- **H1** — assign a rater to a *lesson*. The rater rates all four C0–C3
  packets for that lesson. Max 3 raters per lesson (3-rater consensus).
- **H2** — assign a rater to a *focal learner*. The rater rates the paired
  P0 + P1 packets for that learner. Max 3 raters per focal case.
- **audit** — assign a rater to a *source-audit item*. Each item gets
  exactly 2 non-adjudicator raters; an optional 1 adjudicator joins when
  scores diverge.

Every method is idempotent: assigning a rater who already holds that scope
returns the existing row instead of raising.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.infrastructure.models import (
    EvaluationAuditItem,
    EvaluationRater,
    RaterAssignment,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.models import Experiment, ExperimentFocalCase
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.teaching.models.syllabus import LessonPeriod
from app.shared.ids import PublicIdPrefix, new_public_id

HYPOTHESIS_H1 = "H1"
HYPOTHESIS_H2 = "H2"
HYPOTHESIS_AUDIT = "audit"

_H1_MAX_RATERS_PER_LESSON = 3
_H2_MAX_RATERS_PER_FOCAL_CASE = 3
_AUDIT_MAX_RATERS_PER_ITEM = 2
_AUDIT_MAX_ADJUDICATORS_PER_ITEM = 1


@dataclass(frozen=True)
class MyQueueLine:
    """One assignment as the rater sees it in their queue."""

    assignment_id: str
    hypothesis: str
    scope_id: str
    is_adjudicator: bool


@dataclass(frozen=True)
class MyQueue:
    """An actor-rater's assignments grouped by hypothesis (drives the rater landing)."""

    rater_id: str
    h1: list[MyQueueLine]
    h2: list[MyQueueLine]
    audit: list[MyQueueLine]


class RaterAssignmentService:
    """Create + read rater assignments with the protocol's caps enforced."""

    def __init__(
        self,
        repository: EvaluationRepositoryPort | None = None,
        experiment_repository: ExperimentRepositoryPort | None = None,
    ) -> None:
        self.repository = repository or EvaluationRepository()
        self.experiment_repository = experiment_repository or ExperimentRepository()

    # ---------- writes ----------

    async def assign_h1(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        rater_public_id: str,
        lesson_period_id: uuid.UUID,
        assigned_by: str | None,
    ) -> RaterAssignment:
        """Assign a rater to all C0–C3 packets for one lesson (max 3 per lesson)."""
        experiment, rater = await self._resolve_experiment_and_rater(
            db, experiment_id=experiment_id, rater_public_id=rater_public_id
        )
        await self._assert_lesson_in_experiment(
            db, experiment=experiment, lesson_period_id=lesson_period_id
        )
        return await self._create_or_get(
            db,
            experiment_db_id=experiment.id,
            rater_db_id=rater.id,
            hypothesis=HYPOTHESIS_H1,
            scope_id=str(lesson_period_id),
            is_adjudicator=False,
            cap=_H1_MAX_RATERS_PER_LESSON,
            cap_message="max 3 raters per lesson for H1",
            assigned_by=assigned_by,
        )

    async def assign_h2(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        rater_public_id: str,
        focal_case_id: str,
        assigned_by: str | None,
    ) -> RaterAssignment:
        """Assign a rater to a focal learner's P0 + P1 pair (max 3 per learner)."""
        experiment, rater = await self._resolve_experiment_and_rater(
            db, experiment_id=experiment_id, rater_public_id=rater_public_id
        )
        await self._assert_focal_case_in_experiment(
            db, experiment=experiment, focal_case_id=focal_case_id
        )
        return await self._create_or_get(
            db,
            experiment_db_id=experiment.id,
            rater_db_id=rater.id,
            hypothesis=HYPOTHESIS_H2,
            scope_id=focal_case_id,
            is_adjudicator=False,
            cap=_H2_MAX_RATERS_PER_FOCAL_CASE,
            cap_message="max 3 raters per focal case for H2",
            assigned_by=assigned_by,
        )

    async def assign_audit(
        self,
        *,
        db: AsyncSession,
        audit_item_id: str,
        rater_public_id: str,
        is_adjudicator: bool,
        assigned_by: str | None,
    ) -> RaterAssignment:
        """Assign a rater to a source-audit item.

        Two non-adjudicator raters per item; one optional adjudicator on top
        for tie-breaking. The audit item itself anchors back to the
        experiment via its execution.
        """
        audit_item = await self._audit_item_or_error(db, audit_item_id=audit_item_id)
        experiment = await self._experiment_for_audit_item(db, audit_item=audit_item)
        rater = await self._rater_or_error(db, rater_public_id=rater_public_id)
        cap = (
            _AUDIT_MAX_ADJUDICATORS_PER_ITEM
            if is_adjudicator
            else _AUDIT_MAX_RATERS_PER_ITEM
        )
        # Counts are partitioned by adjudicator-vs-primary, so each role-slot has
        # its own cap and the two don't crowd each other out.
        return await self._create_or_get(
            db,
            experiment_db_id=experiment.id,
            rater_db_id=rater.id,
            hypothesis=HYPOTHESIS_AUDIT,
            scope_id=audit_item_id,
            is_adjudicator=is_adjudicator,
            cap=cap,
            cap_message=(
                "audit items already have an adjudicator"
                if is_adjudicator
                else "audit items have exactly 2 non-adjudicator raters"
            ),
            assigned_by=assigned_by,
            count_filter="adjudicator" if is_adjudicator else "primary",
        )

    # ---------- reads ----------

    async def my_queue(self, *, db: AsyncSession, rater: EvaluationRater) -> MyQueue:
        """Group a rater's assignments by hypothesis (drives the rater landing)."""
        rows = await self.repository.list_assignments_for_rater(db, rater_db_id=rater.id)
        h1: list[MyQueueLine] = []
        h2: list[MyQueueLine] = []
        audit: list[MyQueueLine] = []
        for row in rows:
            line = MyQueueLine(
                assignment_id=row.assignment_id,
                hypothesis=row.hypothesis,
                scope_id=row.scope_id,
                is_adjudicator=row.is_adjudicator,
            )
            if row.hypothesis == HYPOTHESIS_H1:
                h1.append(line)
            elif row.hypothesis == HYPOTHESIS_H2:
                h2.append(line)
            elif row.hypothesis == HYPOTHESIS_AUDIT:
                audit.append(line)
        return MyQueue(rater_id=rater.rater_id, h1=h1, h2=h2, audit=audit)

    # ---------- internals ----------

    async def _create_or_get(
        self,
        db: AsyncSession,
        *,
        experiment_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
        hypothesis: str,
        scope_id: str,
        is_adjudicator: bool,
        cap: int,
        cap_message: str,
        assigned_by: str | None,
        count_filter: str | None = None,
    ) -> RaterAssignment:
        existing = await self.repository.find_assignment(
            db,
            experiment_db_id=experiment_db_id,
            rater_db_id=rater_db_id,
            hypothesis=hypothesis,
            scope_id=scope_id,
        )
        if existing is not None:
            return existing  # idempotent
        # For audit we partition the cap by adjudicator-vs-primary slots; for
        # H1/H2 the cap covers all assignments on that scope (no adjudicators).
        current = await self.repository.count_assignments_for_scope(
            db,
            experiment_db_id=experiment_db_id,
            hypothesis=hypothesis,
            scope_id=scope_id,
            exclude_adjudicators=(count_filter == "primary"),
            adjudicators_only=(count_filter == "adjudicator"),
        )
        if current >= cap:
            raise EvaluationApplicationError(409, cap_message)
        assignment = RaterAssignment(
            assignment_id=new_public_id(PublicIdPrefix.RATER_ASSIGNMENT),
            experiment_db_id=experiment_db_id,
            rater_db_id=rater_db_id,
            hypothesis=hypothesis,
            scope_id=scope_id,
            is_adjudicator=is_adjudicator,
            assigned_by=assigned_by,
        )
        return await self.repository.save_assignment(db, assignment)

    async def _resolve_experiment_and_rater(
        self, db: AsyncSession, *, experiment_id: str, rater_public_id: str
    ) -> tuple[Experiment, EvaluationRater]:
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        rater = await self._rater_or_error(db, rater_public_id=rater_public_id)
        return experiment, rater

    async def _rater_or_error(
        self, db: AsyncSession, *, rater_public_id: str
    ) -> EvaluationRater:
        rater = await self.repository.get_rater(db, rater_id=rater_public_id)
        if rater is None:
            raise EvaluationApplicationError(404, "rater_not_found")
        return rater

    async def _audit_item_or_error(
        self, db: AsyncSession, *, audit_item_id: str
    ) -> EvaluationAuditItem:
        item = await self.repository.get_audit_item(db, audit_item_id=audit_item_id)
        if item is None:
            raise EvaluationApplicationError(404, "audit_item_not_found")
        return item

    async def _experiment_for_audit_item(
        self, db: AsyncSession, *, audit_item: EvaluationAuditItem
    ) -> Experiment:
        execution = await self.experiment_repository.get_execution_by_db_id(
            db, audit_item.execution_db_id
        )
        if execution is None:
            raise EvaluationApplicationError(409, "audit_item_execution_missing")
        experiment = await self.experiment_repository.get_experiment_by_db_id(
            db, execution.experiment_db_id
        )
        if experiment is None:
            raise EvaluationApplicationError(409, "audit_item_experiment_missing")
        return experiment

    async def _assert_lesson_in_experiment(
        self,
        db: AsyncSession,
        *,
        experiment: Experiment,
        lesson_period_id: uuid.UUID,
    ) -> None:
        """An H1 assignment only makes sense for the experiment's own lesson."""
        if experiment.lesson_period_id is None or experiment.lesson_period_id != lesson_period_id:
            # Verify the lesson period exists at all to differentiate 404 from 409.
            exists = (
                await db.execute(select(LessonPeriod.id).where(LessonPeriod.id == lesson_period_id))
            ).scalar_one_or_none()
            if exists is None:
                raise EvaluationApplicationError(404, "lesson_period_not_found")
            raise EvaluationApplicationError(
                409, "lesson_does_not_belong_to_experiment"
            )

    async def _assert_focal_case_in_experiment(
        self,
        db: AsyncSession,
        *,
        experiment: Experiment,
        focal_case_id: str,
    ) -> None:
        """An H2 assignment must reference a focal case from THIS experiment's executions."""
        from app.domains.experiments.infrastructure.models import ExperimentExecution

        result = await db.execute(
            select(ExperimentFocalCase)
            .join(
                ExperimentExecution,
                ExperimentExecution.id == ExperimentFocalCase.execution_db_id,
            )
            .where(ExperimentFocalCase.experiment_focal_case_id == focal_case_id)
            .where(ExperimentExecution.experiment_db_id == experiment.id)
        )
        if result.scalars().first() is None:
            raise EvaluationApplicationError(
                404, "focal_case_not_found_for_experiment"
            )
