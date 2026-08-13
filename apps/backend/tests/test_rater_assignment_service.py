"""Constraint enforcement on the Phase-H rater assignment service.

These run against in-memory fakes (no DB) — they exercise the cap logic, the
idempotent create-or-get, and the audit-vs-primary partition. The real-DB
integration is verified by the live HTTP smoke against the migrated dev DB.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any

import pytest

from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.rater_assignment_service import (
    HYPOTHESIS_H1,
    RaterAssignmentService,
)
from app.domains.evaluation.infrastructure.models import RaterAssignment
from tests.evaluation_collaborators import NoLearnerNames
from tests.evaluation_collaborators import (
    rater_assignment_service as build_rater_assignment_service,
)


@dataclass
class _FakeEvaluationRepository:
    """In-memory eval repo — only the rater-assignment methods are used here."""

    assignments: list[RaterAssignment] = field(default_factory=list)
    raters: dict[str, Any] = field(default_factory=dict)
    audit_items: dict[str, Any] = field(default_factory=dict)

    async def find_assignment(self, db, *, experiment_db_id, rater_db_id, hypothesis, scope_id):
        for row in self.assignments:
            if (
                row.experiment_db_id == experiment_db_id
                and row.rater_db_id == rater_db_id
                and row.hypothesis == hypothesis
                and row.scope_id == scope_id
            ):
                return row
        return None

    async def count_assignments_for_scope(
        self,
        db,
        *,
        experiment_db_id,
        hypothesis,
        scope_id,
        exclude_adjudicators=False,
        adjudicators_only=False,
    ):
        def keep(row):
            if exclude_adjudicators and row.is_adjudicator:
                return False
            if adjudicators_only and not row.is_adjudicator:
                return False
            return True

        return sum(
            1
            for row in self.assignments
            if row.experiment_db_id == experiment_db_id
            and row.hypothesis == hypothesis
            and row.scope_id == scope_id
            and keep(row)
        )

    async def save_assignment(self, db, assignment):
        self.assignments.append(assignment)
        return assignment

    async def list_assignments_for_rater(self, db, *, rater_db_id):
        return [row for row in self.assignments if row.rater_db_id == rater_db_id]

    async def get_rater(self, db, *, rater_id):
        return self.raters.get(rater_id)

    async def get_audit_item(self, db, *, audit_item_id):
        return self.audit_items.get(audit_item_id)


@dataclass
class _FakeExperimentRepository:
    experiments: dict[str, Any] = field(default_factory=dict)
    experiments_by_db_id: dict[uuid.UUID, Any] = field(default_factory=dict)
    executions_by_db_id: dict[uuid.UUID, Any] = field(default_factory=dict)

    async def get_experiment(self, experiment_id):
        return self.experiments.get(experiment_id)

    async def get_experiment_by_db_id(self, experiment_db_id):
        return self.experiments_by_db_id.get(experiment_db_id)

    async def get_execution_by_db_id(self, execution_db_id):
        return self.executions_by_db_id.get(execution_db_id)


def _make_experiment(*, experiment_id: str = "EXP-1", lesson_period_id: uuid.UUID | None = None):
    exp_db_id = uuid.UUID(int=1)
    return SimpleNamespace(
        id=exp_db_id,
        experiment_id=experiment_id,
        lesson_period_id=lesson_period_id or uuid.UUID(int=99),
    )


def _make_rater(*, rater_id: str = "EVR-1"):
    return SimpleNamespace(
        id=uuid.UUID(int=hash(rater_id) & 0xFFFFFFFF),
        rater_id=rater_id,
    )


def _service_with(eval_repo: _FakeEvaluationRepository, exp_repo: _FakeExperimentRepository):
    return build_rater_assignment_service(repository=eval_repo, experiments=exp_repo)


# ===== H1 =====


@pytest.mark.asyncio
async def test_h1_assignment_succeeds_under_cap() -> None:
    lesson_id = uuid.UUID(int=99)
    experiment = _make_experiment(lesson_period_id=lesson_id)
    eval_repo = _FakeEvaluationRepository(raters={"EVR-1": _make_rater(rater_id="EVR-1")})
    exp_repo = _FakeExperimentRepository(experiments={"EXP-1": experiment})

    result = await _service_with(eval_repo, exp_repo).assign_h1(
        db=_FakeSession(),
        experiment_id="EXP-1",
        rater_public_id="EVR-1",
        lesson_period_id=lesson_id,
        assigned_by="researcher",
    )
    assert result.hypothesis == HYPOTHESIS_H1
    assert result.scope_id == str(lesson_id)
    assert result.is_adjudicator is False
    assert len(eval_repo.assignments) == 1


@pytest.mark.asyncio
async def test_h1_assignment_is_idempotent() -> None:
    lesson_id = uuid.UUID(int=99)
    experiment = _make_experiment(lesson_period_id=lesson_id)
    rater = _make_rater(rater_id="EVR-1")
    eval_repo = _FakeEvaluationRepository(raters={"EVR-1": rater})
    exp_repo = _FakeExperimentRepository(experiments={"EXP-1": experiment})
    svc = _service_with(eval_repo, exp_repo)

    first = await svc.assign_h1(
        db=_FakeSession(),
        experiment_id="EXP-1",
        rater_public_id="EVR-1",
        lesson_period_id=lesson_id,
        assigned_by="researcher",
    )
    second = await svc.assign_h1(
        db=_FakeSession(),
        experiment_id="EXP-1",
        rater_public_id="EVR-1",
        lesson_period_id=lesson_id,
        assigned_by="researcher",
    )
    assert first.assignment_id == second.assignment_id
    assert len(eval_repo.assignments) == 1


@pytest.mark.asyncio
async def test_h1_refuses_fourth_rater_per_lesson() -> None:
    lesson_id = uuid.UUID(int=99)
    experiment = _make_experiment(lesson_period_id=lesson_id)
    rater_ids = [f"EVR-{i}" for i in range(1, 5)]
    eval_repo = _FakeEvaluationRepository(
        raters={rid: _make_rater(rater_id=rid) for rid in rater_ids},
    )
    exp_repo = _FakeExperimentRepository(experiments={"EXP-1": experiment})
    svc = _service_with(eval_repo, exp_repo)

    for rid in rater_ids[:3]:
        await svc.assign_h1(
            db=_FakeSession(),
            experiment_id="EXP-1",
            rater_public_id=rid,
            lesson_period_id=lesson_id,
            assigned_by="researcher",
        )
    assert len(eval_repo.assignments) == 3

    with pytest.raises(EvaluationApplicationError) as info:
        await svc.assign_h1(
            db=_FakeSession(),
            experiment_id="EXP-1",
            rater_public_id=rater_ids[3],
            lesson_period_id=lesson_id,
            assigned_by="researcher",
        )
    assert info.value.status_code == 409
    assert "3 raters" in info.value.detail
    assert len(eval_repo.assignments) == 3


@pytest.mark.asyncio
async def test_h1_refuses_lesson_not_in_experiment() -> None:
    experiment = _make_experiment(lesson_period_id=uuid.UUID(int=99))
    different_lesson = uuid.UUID(int=200)
    eval_repo = _FakeEvaluationRepository(raters={"EVR-1": _make_rater(rater_id="EVR-1")})
    exp_repo = _FakeExperimentRepository(experiments={"EXP-1": experiment})

    # No matching lesson exists, so the "lesson_period_not_found" branch fires
    # before the "doesn't belong" check (LessonPeriod table isn't populated).
    with pytest.raises(EvaluationApplicationError) as info:
        await _service_with(eval_repo, exp_repo).assign_h1(
            db=_FakeSession(),
            experiment_id="EXP-1",
            rater_public_id="EVR-1",
            lesson_period_id=different_lesson,
            assigned_by="researcher",
        )
    assert info.value.status_code == 404


# ===== H2 =====


@pytest.mark.asyncio
async def test_h2_refuses_fourth_rater_per_focal_case() -> None:
    experiment = _make_experiment()
    rater_ids = [f"EVR-{i}" for i in range(1, 5)]
    eval_repo = _FakeEvaluationRepository(
        raters={rid: _make_rater(rater_id=rid) for rid in rater_ids},
    )
    exp_repo = _FakeExperimentRepository(experiments={"EXP-1": experiment})
    svc = _RaterAssignmentServiceWithStubbedFocal(
        eval_repo,
        experiment_repository=exp_repo,
        learner_repository=NoLearnerNames(),
    )

    for rid in rater_ids[:3]:
        await svc.assign_h2(
            db=_FakeSession(),
            experiment_id="EXP-1",
            rater_public_id=rid,
            focal_case_id="EFC-1",
            assigned_by="researcher",
        )
    assert len(eval_repo.assignments) == 3

    with pytest.raises(EvaluationApplicationError) as info:
        await svc.assign_h2(
            db=_FakeSession(),
            experiment_id="EXP-1",
            rater_public_id=rater_ids[3],
            focal_case_id="EFC-1",
            assigned_by="researcher",
        )
    assert info.value.status_code == 409
    assert "focal case" in info.value.detail


# ===== Audit =====


@pytest.mark.asyncio
async def test_audit_allows_2_primary_raters_then_refuses_3rd() -> None:
    experiment = _make_experiment()
    rater_ids = [f"EVR-{i}" for i in range(1, 4)]
    eval_repo = _FakeEvaluationRepository(
        raters={rid: _make_rater(rater_id=rid) for rid in rater_ids},
        audit_items={"SGA-1": SimpleNamespace(execution_db_id=uuid.UUID(int=42))},
    )
    exp_repo = _FakeExperimentRepository(
        experiments={"EXP-1": experiment},
        experiments_by_db_id={experiment.id: experiment},
        executions_by_db_id={uuid.UUID(int=42): SimpleNamespace(experiment_db_id=experiment.id)},
    )
    svc = _service_with(eval_repo, exp_repo)

    await svc.assign_audit(
        db=_FakeSession(),
        audit_item_id="SGA-1",
        rater_public_id="EVR-1",
        is_adjudicator=False,
        assigned_by="researcher",
    )
    await svc.assign_audit(
        db=_FakeSession(),
        audit_item_id="SGA-1",
        rater_public_id="EVR-2",
        is_adjudicator=False,
        assigned_by="researcher",
    )
    with pytest.raises(EvaluationApplicationError) as info:
        await svc.assign_audit(
            db=_FakeSession(),
            audit_item_id="SGA-1",
            rater_public_id="EVR-3",
            is_adjudicator=False,
            assigned_by="researcher",
        )
    assert info.value.status_code == 409
    assert "exactly 2" in info.value.detail


@pytest.mark.asyncio
async def test_audit_adjudicator_slot_is_independent_of_primary_slots() -> None:
    """Two primaries + one adjudicator is allowed; the caps don't crowd each other."""
    experiment = _make_experiment()
    rater_ids = [f"EVR-{i}" for i in range(1, 5)]
    eval_repo = _FakeEvaluationRepository(
        raters={rid: _make_rater(rater_id=rid) for rid in rater_ids},
        audit_items={"SGA-1": SimpleNamespace(execution_db_id=uuid.UUID(int=42))},
    )
    exp_repo = _FakeExperimentRepository(
        experiments={"EXP-1": experiment},
        experiments_by_db_id={experiment.id: experiment},
        executions_by_db_id={uuid.UUID(int=42): SimpleNamespace(experiment_db_id=experiment.id)},
    )
    svc = _service_with(eval_repo, exp_repo)

    await svc.assign_audit(
        db=_FakeSession(),
        audit_item_id="SGA-1",
        rater_public_id="EVR-1",
        is_adjudicator=False,
        assigned_by="researcher",
    )
    await svc.assign_audit(
        db=_FakeSession(),
        audit_item_id="SGA-1",
        rater_public_id="EVR-2",
        is_adjudicator=False,
        assigned_by="researcher",
    )
    adjudicator = await svc.assign_audit(
        db=_FakeSession(),
        audit_item_id="SGA-1",
        rater_public_id="EVR-3",
        is_adjudicator=True,
        assigned_by="researcher",
    )
    assert adjudicator.is_adjudicator is True
    assert len(eval_repo.assignments) == 3

    # A second adjudicator is refused.
    with pytest.raises(EvaluationApplicationError) as info:
        await svc.assign_audit(
            db=_FakeSession(),
            audit_item_id="SGA-1",
            rater_public_id="EVR-4",
            is_adjudicator=True,
            assigned_by="researcher",
        )
    assert info.value.status_code == 409
    assert "adjudicator" in info.value.detail


# ===== Queue =====


@pytest.mark.asyncio
async def test_my_queue_groups_by_hypothesis() -> None:
    experiment = _make_experiment()
    rater = _make_rater(rater_id="EVR-1")
    eval_repo = _FakeEvaluationRepository(
        assignments=[
            RaterAssignment(
                assignment_id="RAS-1",
                experiment_db_id=experiment.id,
                rater_db_id=rater.id,
                hypothesis="H1",
                scope_id="LESSON-1",
                is_adjudicator=False,
            ),
            RaterAssignment(
                assignment_id="RAS-2",
                experiment_db_id=experiment.id,
                rater_db_id=rater.id,
                hypothesis="H2",
                scope_id="EFC-1",
                is_adjudicator=False,
            ),
            RaterAssignment(
                assignment_id="RAS-3",
                experiment_db_id=experiment.id,
                rater_db_id=rater.id,
                hypothesis="audit",
                scope_id="SGA-1",
                is_adjudicator=True,
            ),
        ]
    )
    exp_repo = _FakeExperimentRepository()
    queue = await _service_with(eval_repo, exp_repo).my_queue(db=_FakeSession(), rater=rater)
    assert queue.rater_id == "EVR-1"
    assert [line.assignment_id for line in queue.h1] == ["RAS-1"]
    assert [line.assignment_id for line in queue.h2] == ["RAS-2"]
    assert len(queue.audit) == 1
    assert queue.audit[0].is_adjudicator is True


# ===== Helpers =====


class _FakeSession:
    """Minimal in-memory stand-in for AsyncSession used by the cap-logic tests.

    Everything else flows through the faked repositories; only two service paths
    touch the session directly, and both are satisfied by an empty result:

    * the ``SELECT ... FOR UPDATE`` row-lock in ``_create_or_get`` (result is
      discarded — the call just needs to not blow up), and
    * the ``LessonPeriod`` existence probe in ``_assert_lesson_in_experiment``
      (``scalar_one_or_none() is None`` drives the ``lesson_period_not_found`` 404).

    The real lock + unique-constraint behaviour under concurrency is covered by
    the DB-backed tests in ``test_concurrency_*`` — these stay fast, pure fakes.
    """

    async def execute(self, statement):
        return SimpleNamespace(
            scalar_one_or_none=lambda: None,
            scalars=lambda: SimpleNamespace(first=lambda: None),
        )


class _RaterAssignmentServiceWithStubbedFocal(RaterAssignmentService):
    """Bypass the focal-case lookup so H2 cap tests don't need a real session."""

    async def _assert_focal_case_in_experiment(self, db, *, experiment, focal_case_id) -> None:
        return None
