"""Ports for the experiments application layer (Dependency Inversion).

The application services depend on these Protocols, not on
``ExperimentRepository`` directly — see ``code-design-rules.md`` Rule 1. The
concrete SQLAlchemy implementation in ``infrastructure/repository.py``
structurally satisfies the port; tests substitute a fake.

Surface limited to the methods called externally (44/50 — six methods are
internal-only or currently unused).
"""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.evaluation.infrastructure.models import EvaluationPacket
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.domain.types import Hypothesis
from app.domains.experiments.infrastructure.models import (
    C4GovernanceDecision,
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
    Investigation,
    InvestigationLesson,
)
from app.domains.learners.models import LearnerProfile
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace


class ExperimentRepositoryPort(Protocol):
    """The persistence surface the experiments application services depend on."""

    # --- Workspace / lessons / plan-versions (read-side) ---
    async def get_workspace(
        self, db: AsyncSession, workspace_id: uuid.UUID
    ) -> TeacherWorkspace | None: ...
    async def list_workspaces_by_ids(
        self, db: AsyncSession, workspace_ids: Sequence[uuid.UUID]
    ) -> list[TeacherWorkspace]:
        """Batch variant of ``get_workspace`` — same joinedload fan-out across many.

        Used by ``list_experiment_views`` to retire the per-experiment
        ``get_experiment_context`` loop.
        """
        ...

    async def list_researcher_workspaces(
        self, db: AsyncSession, *, school_id: uuid.UUID | None = None
    ) -> Sequence[TeacherWorkspace]: ...

    async def list_lessons_for_term_class_subject(
        self, db: AsyncSession, *, term_class_subject_id: uuid.UUID
    ) -> list[LessonPeriod]: ...

    async def get_lesson_period(
        self, db: AsyncSession, lesson_period_id: uuid.UUID
    ) -> LessonPeriod | None: ...
    async def list_lesson_periods_by_ids(
        self, db: AsyncSession, lesson_period_ids: Sequence[uuid.UUID]
    ) -> list[LessonPeriod]:
        """Batch variant of ``get_lesson_period`` — one ``IN(...)`` query.

        Carries the same subtopic + scheme_of_work joinedloads as the
        single-row method.
        """
        ...

    async def list_approved_plan_versions_for_session(
        self, db: AsyncSession, *, lesson_period_id: uuid.UUID
    ) -> list[tuple[PlanVersion, LessonPlan]]: ...
    async def list_approved_plan_versions_for_lesson_periods(
        self, db: AsyncSession, *, lesson_period_ids: Sequence[uuid.UUID]
    ) -> list[tuple[PlanVersion, LessonPlan]]:
        """Batch variant: ALL approved plan-versions across the given lesson periods.

        Retires the per-lesson N+1 in
        ``ExperimentContextApplicationService.list_workspace_lessons``.
        """
        ...

    async def get_plan_version(
        self, db: AsyncSession, plan_version_id: str
    ) -> PlanVersion | None: ...

    async def get_plan_version_plan(
        self, db: AsyncSession, *, plan_version_id: str
    ) -> tuple[PlanVersion, LessonPlan] | None: ...
    async def list_plan_version_plans_by_ids(
        self, db: AsyncSession, plan_version_ids: Sequence[str]
    ) -> list[tuple[PlanVersion, LessonPlan]]:
        """Batch variant of ``get_plan_version_plan`` — one ``IN(...)`` query.

        Used by ``list_experiment_views`` to retire the per-experiment
        ``plan_version_record_or_error`` lookup.
        """
        ...

    # --- Authorization helpers ---
    async def is_workspace_owned_by_teacher(
        self,
        *,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        teacher_id: uuid.UUID,
    ) -> bool: ...

    # --- Experiment CRUD ---
    async def save_experiment(self, db: AsyncSession, experiment: Experiment) -> Experiment: ...
    async def update_experiment(self, db: AsyncSession, experiment: Experiment) -> Experiment: ...
    async def get_experiment(self, db: AsyncSession, experiment_id: str) -> Experiment | None: ...
    async def list_experiments_by_public_ids(
        self, db: AsyncSession, experiment_ids: Sequence[str]
    ) -> list[Experiment]:
        """Batch variant: one ``WHERE experiment_id IN (...)`` query.

        Retires the per-experiment_id ``get_experiment`` call in
        ``StatisticsApplicationService.investigation_results_rollup``.
        """
        ...

    async def get_experiment_by_db_id(
        self, db: AsyncSession, experiment_db_id: uuid.UUID
    ) -> Experiment | None: ...
    async def get_experiment_for_workspace_plan(
        self,
        db: AsyncSession,
        *,
        teacher_workspace_id: uuid.UUID,
        plan_version_id: str,
    ) -> Experiment | None: ...
    async def get_experiment_for_workspace_lesson(
        self,
        db: AsyncSession,
        *,
        teacher_workspace_id: uuid.UUID,
        lesson_period_id: uuid.UUID,
    ) -> Experiment | None: ...
    async def set_experiment_plan_version(
        self,
        db: AsyncSession,
        experiment: Experiment,
        plan_version_id: str,
    ) -> Experiment: ...
    async def list_experiments(
        self,
        db: AsyncSession,
        *,
        filters: ExperimentListFilters,
    ) -> Sequence[Experiment]: ...
    async def evaluation_modes_for_experiments(
        self, db: AsyncSession, experiment_db_ids: Sequence[uuid.UUID]
    ) -> dict[uuid.UUID, str]: ...

    # --- Execution + condition-run + focal-case + packet writes/reads ---
    async def save_execution(
        self, db: AsyncSession, execution: ExperimentExecution
    ) -> ExperimentExecution: ...
    async def update_execution(self, db: AsyncSession, execution: ExperimentExecution) -> None: ...
    async def save_focal_case(
        self, db: AsyncSession, focal_case: ExperimentFocalCase
    ) -> ExperimentFocalCase: ...
    async def save_packets(
        self, db: AsyncSession, *, packets: list[EvaluationPacket]
    ) -> list[EvaluationPacket]: ...
    async def delete_packets(self, db: AsyncSession, *, packet_ids: list[uuid.UUID]) -> None: ...
    async def get_execution(
        self, db: AsyncSession, execution_id: str
    ) -> ExperimentExecution | None: ...
    async def get_execution_by_db_id(
        self, db: AsyncSession, execution_db_id: uuid.UUID
    ) -> ExperimentExecution | None: ...
    async def list_executions_for_experiment(
        self, db: AsyncSession, experiment_db_id: uuid.UUID
    ) -> list[ExperimentExecution]: ...
    async def list_executions_for_experiments(
        self, db: AsyncSession, experiment_db_ids: Sequence[uuid.UUID]
    ) -> list[ExperimentExecution]:
        """Batch variant: one ``WHERE experiment_db_id IN (...)`` query.

        Retires per-experiment ``list_executions_for_experiment`` loops.
        """
        ...

    async def list_condition_runs(
        self, db: AsyncSession, execution_db_id: uuid.UUID
    ) -> list[ExperimentConditionRun]: ...
    async def list_condition_runs_for_executions(
        self, db: AsyncSession, execution_db_ids: Sequence[uuid.UUID]
    ) -> list[ExperimentConditionRun]:
        """Batch variant: ALL condition runs for the given executions in one query.

        Use this from view-services that iterate over a known list of
        ``ExperimentExecution`` rows — calling ``list_condition_runs`` in a
        loop is the N+1 pattern this method exists to retire.
        """
        ...

    async def list_focal_cases(
        self, db: AsyncSession, execution_db_id: uuid.UUID
    ) -> list[ExperimentFocalCase]: ...
    async def list_packets(
        self, db: AsyncSession, execution_db_id: uuid.UUID
    ) -> list[EvaluationPacket]: ...
    async def list_packets_for_executions(
        self, db: AsyncSession, execution_db_ids: Sequence[uuid.UUID]
    ) -> list[EvaluationPacket]:
        """Batch variant: ALL packets for the given executions in one query.

        Same role as ``list_condition_runs_for_executions`` — retires the
        per-execution loop that view-services were doing.
        """
        ...

    # --- Sequences ---
    async def next_attempt_number(
        self, db: AsyncSession, *, experiment_db_id: uuid.UUID, hypothesis: Hypothesis
    ) -> int: ...
    async def next_experiment_code_sequence(self, db: AsyncSession, *, code_prefix: str) -> int: ...

    # --- Learner reads / diagnostics ---
    async def list_all_learners_for_class(
        self, db: AsyncSession, *, class_id: uuid.UUID
    ) -> list[LearnerProfile]: ...
    async def count_learners_for_class(self, db: AsyncSession, *, class_id: uuid.UUID) -> int: ...
    async def count_learners_per_class(
        self, db: AsyncSession, *, class_ids: Sequence[uuid.UUID]
    ) -> dict[uuid.UUID, int]:
        """Batch variant: one ``GROUP BY class_id`` query.

        Returns ``{class_id: count}``. Classes with zero learners are
        absent from the dict; callers should treat ``.get(class_id, 0)``
        as canonical.
        """
        ...

    async def count_diagnostics_for_class_plan(
        self, db: AsyncSession, *, class_id: uuid.UUID, plan_version_id: str
    ) -> int: ...
    async def count_diagnostics_per_class_plan(
        self,
        db: AsyncSession,
        *,
        pairs: Sequence[tuple[uuid.UUID, str]],
    ) -> dict[tuple[uuid.UUID, str], int]:
        """Batch variant: one query keyed by ``(class_id, plan_version_id)`` pairs.

        Returns ``{(class_id, plan_version_id): count}``. Missing pairs map
        to zero implicitly; callers should ``.get(pair, 0)``.
        """
        ...

    async def latest_diagnostic_for_learner(
        self, db: AsyncSession, *, student_id: str, plan_version_id: str
    ) -> ExitTicketSubmission | None: ...
    async def latest_diagnostic_per_student(
        self, db: AsyncSession, *, student_ids: Sequence[str], plan_version_id: str
    ) -> dict[str, ExitTicketSubmission]:
        """Batch variant: latest diagnostic per student in one query.

        Retires the per-learner N+1 in ``list_focal_learner_candidates``.
        """
        ...

    # --- Artefacts (read + status writes) ---
    async def get_latest_class_level_artefact(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        approved_only: bool = False,
    ) -> Artefact | None: ...
    async def latest_class_level_artefacts_per_plan_version(
        self,
        db: AsyncSession,
        *,
        plan_version_ids: Sequence[str],
        approved_only: bool = False,
    ) -> dict[str, Artefact]:
        """Batch variant: latest class-level artefact per plan_version_id in one query.

        ``DISTINCT ON (plan_version_id) ORDER BY ..., created_at DESC``.
        Missing plan_versions are absent from the dict.
        """
        ...

    async def get_artefact(self, db: AsyncSession, artefact_id: str) -> Artefact | None: ...
    async def list_artefacts_by_ids(
        self, db: AsyncSession, artefact_ids: Sequence[str]
    ) -> list[Artefact]:
        """Batch variant: one ``WHERE artefact_id IN (...)`` query.

        Retires the per-execution ``get_artefact`` loop in C4-governance
        ``_find_approved_c4_artefact`` when called across many experiments.
        """
        ...

    async def current_artefacts_by_condition_run(
        self, db: AsyncSession, run_ids: Sequence[str]
    ) -> dict[str, Artefact]:
        """Map each condition-run id to its current pack via the back-pointer.

        The run↔artefact link is stored once, on the artefact side
        (``Artefact.experiment_condition_run_id``). 1-or-many-safe: approved
        version wins, else latest. One query for the whole set.
        """
        ...

    async def current_artefact_for_condition_run(
        self, db: AsyncSession, run_id: str
    ) -> Artefact | None:
        """Single-run variant of ``current_artefacts_by_condition_run``."""
        ...

    async def set_artefact_review_status(
        self,
        db: AsyncSession,
        *,
        artefact_id: str,
        review_status: ArtefactReviewStatus,
        reviewed_by: str | None,
    ) -> Artefact | None: ...

    # --- Investigations ---
    async def save_investigation(
        self, db: AsyncSession, investigation: Investigation
    ) -> Investigation: ...
    async def get_investigation(
        self, db: AsyncSession, investigation_id: str
    ) -> Investigation | None: ...
    async def list_investigations(
        self, db: AsyncSession, *, teacher_workspace_id: uuid.UUID | None = None
    ) -> Sequence[Investigation]: ...
    async def next_investigation_code_sequence(self, db: AsyncSession) -> int: ...
    async def replace_investigation_lessons(
        self,
        db: AsyncSession,
        *,
        investigation_db_id: uuid.UUID,
        lesson_period_ids: list[uuid.UUID],
    ) -> None: ...
    async def list_investigation_lessons(
        self, db: AsyncSession, investigation_db_id: uuid.UUID
    ) -> Sequence[InvestigationLesson]: ...
    async def get_investigation_for_lesson_period(
        self,
        db: AsyncSession,
        *,
        lesson_period_id: uuid.UUID,
        teacher_workspace_id: uuid.UUID | None = None,
    ) -> Investigation | None: ...
    async def list_under_study_lesson_period_ids(
        self, db: AsyncSession, *, teacher_workspace_id: uuid.UUID
    ) -> set[uuid.UUID]: ...

    # --- C4 teacher-governance (the most-independent extractable concern) ---
    async def save_c4_governance_decision(
        self, db: AsyncSession, decision: C4GovernanceDecision
    ) -> C4GovernanceDecision: ...
    async def list_c4_governance_decisions(
        self, db: AsyncSession, *, experiment_db_ids: list[uuid.UUID]
    ) -> list[C4GovernanceDecision]: ...
