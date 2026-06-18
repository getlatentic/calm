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
from sqlalchemy.exc import IntegrityError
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
from app.domains.learners.infrastructure.repository import LearnerRepository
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


@dataclass(frozen=True)
class AssignedRater:
    """One rater holding one slot."""

    assignment_id: str
    rater_id: str
    display_name: str
    is_adjudicator: bool


@dataclass(frozen=True)
class H1AssignmentSlot:
    lesson_period_id: str
    lesson_title: str | None
    raters: list[AssignedRater]
    capacity: int


@dataclass(frozen=True)
class H2AssignmentSlot:
    focal_case_id: str
    student_id: str
    student_full_name: str | None
    focal_case_type: str
    raters: list[AssignedRater]
    capacity: int


@dataclass(frozen=True)
class AuditAssignmentSlot:
    audit_item_id: str
    raters: list[AssignedRater]
    adjudicators: list[AssignedRater]
    capacity: int
    adjudicator_capacity: int


@dataclass(frozen=True)
class ExperimentAssignments:
    """Every assignment slot for one experiment + capacity hints, ready for the picker."""

    experiment_id: str
    h1: H1AssignmentSlot | None
    h2: list[H2AssignmentSlot]
    audit: list[AuditAssignmentSlot]


class RaterAssignmentService:
    """Create + read rater assignments with the protocol's caps enforced."""

    def __init__(
        self,
        repository: EvaluationRepositoryPort | None = None,
        experiment_repository: ExperimentRepositoryPort | None = None,
        learner_repository: LearnerRepository | None = None,
    ) -> None:
        self.repository = repository or EvaluationRepository()
        self.experiment_repository = experiment_repository or ExperimentRepository()
        self.learner_repository = learner_repository or LearnerRepository()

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
        cap = _AUDIT_MAX_ADJUDICATORS_PER_ITEM if is_adjudicator else _AUDIT_MAX_RATERS_PER_ITEM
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

    async def assign_experiment_bundle(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        rater_public_id: str,
        include_audit: bool,
        assigned_by: str | None,
    ) -> dict[str, int]:
        """Assign one rater to the experiment's WHOLE protocol scope in one action.

        Protocol distribution rule: a rater assigned to a lesson rates all of its
        anonymous candidates, and a rater assigned to a focal learner rates both of
        that learner's candidates — so the bundle is the H1 lesson + every H2 focal
        case (+ optionally every audit item as a primary auditor). Existing
        assignments are reused (idempotent); per-scope caps still apply. Repeating
        the action with two more raters yields the 3-ratings-per-candidate target.
        """
        experiment, _rater = await self._resolve_experiment_and_rater(
            db, experiment_id=experiment_id, rater_public_id=rater_public_id
        )
        counts = {"h1": 0, "h2": 0, "audit": 0}
        if experiment.lesson_period_id is not None:
            await self.assign_h1(
                db=db,
                experiment_id=experiment_id,
                rater_public_id=rater_public_id,
                lesson_period_id=experiment.lesson_period_id,
                assigned_by=assigned_by,
            )
            counts["h1"] = 1
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        execution_db_ids = [execution.id for execution in executions]
        for execution_db_id in execution_db_ids:
            for focal_case in await self.experiment_repository.list_focal_cases(
                db, execution_db_id
            ):
                await self.assign_h2(
                    db=db,
                    experiment_id=experiment_id,
                    rater_public_id=rater_public_id,
                    focal_case_id=focal_case.experiment_focal_case_id,
                    assigned_by=assigned_by,
                )
                counts["h2"] += 1
        if include_audit:
            audit_items = await self.repository.list_audit_items_for_executions(
                db, execution_db_ids=execution_db_ids
            )
            for item in audit_items:
                await self.assign_audit(
                    db=db,
                    audit_item_id=item.audit_item_id,
                    rater_public_id=rater_public_id,
                    is_adjudicator=False,
                    assigned_by=assigned_by,
                )
                counts["audit"] += 1
        return counts

    # ---------- reads ----------

    async def experiment_assignments(
        self, *, db: AsyncSession, experiment_id: str
    ) -> ExperimentAssignments:
        """Every slot for one experiment, with raters and capacity counts.

        The H1 slot is single (one lesson per experiment). H2 slots come from
        every focal case across the experiment's executions; audit slots come
        from every audit item. Existing assignments are joined to each slot so
        the picker can render "Rater 1 / 2 / 3 of 3" inline.
        """
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        execution_db_ids = [execution.id for execution in executions]
        focal_cases: list[ExperimentFocalCase] = []
        for execution_db_id in execution_db_ids:
            focal_cases.extend(
                await self.experiment_repository.list_focal_cases(db, execution_db_id)
            )
        audit_items = await self.repository.list_audit_items_for_executions(
            db, execution_db_ids=execution_db_ids
        )

        assignments = await self.repository.list_assignments_for_experiment(
            db, experiment_db_id=experiment.id
        )
        # Cheap rater hydration — pull all raters once, dict by id.
        raters_by_db_id = {rater.id: rater for rater in await self.repository.list_raters(db)}

        def _hydrate(row: RaterAssignment) -> AssignedRater:
            rater = raters_by_db_id.get(row.rater_db_id)
            return AssignedRater(
                assignment_id=row.assignment_id,
                rater_id=rater.rater_id if rater else "",
                display_name=rater.display_name if rater else "(unknown)",
                is_adjudicator=row.is_adjudicator,
            )

        by_scope_h1: dict[str, list[AssignedRater]] = {}
        by_scope_h2: dict[str, list[AssignedRater]] = {}
        audit_primaries: dict[str, list[AssignedRater]] = {}
        audit_adjudicators: dict[str, list[AssignedRater]] = {}
        for row in assignments:
            hydrated = _hydrate(row)
            if row.hypothesis == HYPOTHESIS_H1:
                by_scope_h1.setdefault(row.scope_id, []).append(hydrated)
            elif row.hypothesis == HYPOTHESIS_H2:
                by_scope_h2.setdefault(row.scope_id, []).append(hydrated)
            elif row.hypothesis == HYPOTHESIS_AUDIT:
                bucket = audit_adjudicators if row.is_adjudicator else audit_primaries
                bucket.setdefault(row.scope_id, []).append(hydrated)

        h1_slot: H1AssignmentSlot | None = None
        if experiment.lesson_period_id is not None:
            lesson_period_id_str = str(experiment.lesson_period_id)
            lesson_title = await self._lesson_title(db, experiment.lesson_period_id)
            h1_slot = H1AssignmentSlot(
                lesson_period_id=lesson_period_id_str,
                lesson_title=lesson_title,
                raters=by_scope_h1.get(lesson_period_id_str, []),
                capacity=_H1_MAX_RATERS_PER_LESSON,
            )

        names_by_student_id = await self.learner_repository.list_names_by_student_ids(
            db, {case.student_id for case in focal_cases}
        )
        h2_slots = [
            H2AssignmentSlot(
                focal_case_id=case.experiment_focal_case_id,
                student_id=case.student_id,
                student_full_name=names_by_student_id.get(case.student_id),
                focal_case_type=case.focal_case_type,
                raters=by_scope_h2.get(case.experiment_focal_case_id, []),
                capacity=_H2_MAX_RATERS_PER_FOCAL_CASE,
            )
            for case in focal_cases
        ]

        audit_slots = [
            AuditAssignmentSlot(
                audit_item_id=item.audit_item_id,
                raters=audit_primaries.get(item.audit_item_id, []),
                adjudicators=audit_adjudicators.get(item.audit_item_id, []),
                capacity=_AUDIT_MAX_RATERS_PER_ITEM,
                adjudicator_capacity=_AUDIT_MAX_ADJUDICATORS_PER_ITEM,
            )
            for item in audit_items
        ]

        return ExperimentAssignments(
            experiment_id=experiment_id,
            h1=h1_slot,
            h2=h2_slots,
            audit=audit_slots,
        )

    async def _lesson_title(self, db: AsyncSession, lesson_period_id: uuid.UUID) -> str | None:
        """The lesson's display title, or ``None`` when the period has none."""
        result = await db.execute(
            select(LessonPeriod.title).where(LessonPeriod.id == lesson_period_id)
        )
        return result.scalar_one_or_none()

    async def list_raters(self, *, db: AsyncSession) -> list[EvaluationRater]:
        """Every rater profile, alphabetically — drives the admin picker."""
        return await self.repository.list_raters(db)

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
        # A unique constraint can't express a count cap, so serialize cap
        # enforcement per experiment: lock the experiment row before count+insert
        # so concurrent assignments can't all read "under cap" and overflow it.
        await db.execute(
            select(Experiment.id).where(Experiment.id == experiment_db_id).with_for_update()
        )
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
        try:
            return await self.repository.save_assignment(db, assignment)
        except IntegrityError:
            # A concurrent assign of the SAME (experiment, rater, hypothesis, scope) won the
            # uq_rater_assignments_unique race between find_assignment above and this insert
            # (e.g. a double-click, or two overlapping bundle assignments for one rater).
            # Converge to the documented idempotent behaviour: roll back, re-fetch the winner's
            # row with plain values, return it — not a 500.
            await db.rollback()
            existing = await self.repository.find_assignment(
                db,
                experiment_db_id=experiment_db_id,
                rater_db_id=rater_db_id,
                hypothesis=hypothesis,
                scope_id=scope_id,
            )
            if existing is not None:
                return existing
            raise

    async def _resolve_experiment_and_rater(
        self, db: AsyncSession, *, experiment_id: str, rater_public_id: str
    ) -> tuple[Experiment, EvaluationRater]:
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        rater = await self._rater_or_error(db, rater_public_id=rater_public_id)
        return experiment, rater

    async def _rater_or_error(self, db: AsyncSession, *, rater_public_id: str) -> EvaluationRater:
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
            raise EvaluationApplicationError(409, "lesson_does_not_belong_to_experiment")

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
            raise EvaluationApplicationError(404, "focal_case_not_found_for_experiment")
