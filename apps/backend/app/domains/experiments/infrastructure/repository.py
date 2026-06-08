from __future__ import annotations

import uuid
from collections import defaultdict
from collections.abc import Sequence
from typing import cast

from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.domains.artefacts.core.domain.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.evaluation.infrastructure.models import EvaluationPacket, EvaluationRating
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.domain.types import Hypothesis, InvestigationStatus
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
from app.domains.school.models.structure import Class, Course
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import LessonPeriod, SchemeOfWork, TeacherWorkspace
from app.shared.time import utc_now


class ExperimentRepository:
    async def get_workspace(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
    ) -> TeacherWorkspace | None:
        result = await db.execute(
            select(TeacherWorkspace)
            .where(TeacherWorkspace.id == workspace_id)
            .options(
                joinedload(TeacherWorkspace.teacher),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.classroom)
                .joinedload(Class.school),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.subject),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.grade_level),
            )
        )
        return result.scalars().first()

    async def list_workspaces_by_ids(
        self,
        db: AsyncSession,
        workspace_ids: Sequence[uuid.UUID],
    ) -> list[TeacherWorkspace]:
        if not workspace_ids:
            return []
        result = await db.execute(
            select(TeacherWorkspace)
            .where(TeacherWorkspace.id.in_(workspace_ids))
            .options(
                joinedload(TeacherWorkspace.teacher),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.classroom)
                .joinedload(Class.school),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.subject),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.grade_level),
            )
        )
        return list(result.scalars().unique().all())

    async def list_researcher_workspaces(
        self,
        db: AsyncSession,
        *,
        school_id: uuid.UUID | None = None,
    ) -> Sequence[TeacherWorkspace]:
        stmt = (
            select(TeacherWorkspace)
            .join(TeacherWorkspace.term_class_subject)
            .join(TermClassSubject.classroom)
            .join(Class.school)
            .options(
                joinedload(TeacherWorkspace.teacher),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.classroom)
                .joinedload(Class.school),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.subject),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.grade_level),
            )
            .order_by(TeacherWorkspace.created_at.desc())
        )
        if school_id is not None:
            stmt = stmt.where(Class.school_id == school_id)
        result = await db.execute(stmt)
        return result.scalars().unique().all()

    async def list_lessons_for_term_class_subject(
        self,
        db: AsyncSession,
        *,
        term_class_subject_id: uuid.UUID,
    ) -> list[LessonPeriod]:
        result = await db.execute(
            select(LessonPeriod)
            .join(LessonPeriod.scheme_of_work)
            .where(SchemeOfWork.term_class_subject_id == term_class_subject_id)
            .options(
                joinedload(LessonPeriod.subtopic),
                joinedload(LessonPeriod.scheme_of_work),
            )
            .order_by(SchemeOfWork.week_number.asc(), LessonPeriod.period_number.asc())
        )
        return list(result.scalars().all())

    async def list_lesson_periods_by_ids(
        self,
        db: AsyncSession,
        lesson_period_ids: Sequence[uuid.UUID],
    ) -> list[LessonPeriod]:
        if not lesson_period_ids:
            return []
        result = await db.execute(
            select(LessonPeriod)
            .where(LessonPeriod.id.in_(lesson_period_ids))
            .options(
                joinedload(LessonPeriod.subtopic),
                joinedload(LessonPeriod.scheme_of_work),
            )
        )
        return list(result.scalars().unique().all())

    async def get_lesson_period(
        self,
        db: AsyncSession,
        lesson_period_id: uuid.UUID,
    ) -> LessonPeriod | None:
        result = await db.execute(
            select(LessonPeriod)
            .where(LessonPeriod.id == lesson_period_id)
            .options(
                joinedload(LessonPeriod.subtopic),
                joinedload(LessonPeriod.scheme_of_work),
            )
        )
        return result.scalars().first()

    async def list_approved_plan_versions_for_session(
        self,
        db: AsyncSession,
        *,
        lesson_period_id: uuid.UUID,
    ) -> list[tuple[PlanVersion, LessonPlan]]:
        result = await db.execute(
            select(PlanVersion, LessonPlan)
            .join(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
            .where(
                LessonPlan.lesson_period_id == lesson_period_id,
                PlanVersion.status == PlanVersionStatus.APPROVED,
            )
            .order_by(
                PlanVersion.approved_at.desc().nullslast(),
                PlanVersion.created_at.desc(),
            )
        )
        return cast(list[tuple[PlanVersion, LessonPlan]], list(result.all()))

    async def list_approved_plan_versions_for_lesson_periods(
        self,
        db: AsyncSession,
        *,
        lesson_period_ids: Sequence[uuid.UUID],
    ) -> list[tuple[PlanVersion, LessonPlan]]:
        """Batch variant: one ``WHERE lesson_period_id IN (...)`` query.

        Retires the per-lesson loop in ``list_workspace_lessons``. Ordering
        is the same as the single-lesson variant — callers that need
        per-lesson grouping group by ``lesson_plan.lesson_period_id``.
        """
        if not lesson_period_ids:
            return []
        result = await db.execute(
            select(PlanVersion, LessonPlan)
            .join(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
            .where(
                LessonPlan.lesson_period_id.in_(lesson_period_ids),
                PlanVersion.status == PlanVersionStatus.APPROVED,
            )
            .order_by(
                PlanVersion.approved_at.desc().nullslast(),
                PlanVersion.created_at.desc(),
            )
        )
        return cast(list[tuple[PlanVersion, LessonPlan]], list(result.all()))

    async def get_plan_version(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> PlanVersion | None:
        result = await db.execute(
            select(PlanVersion).where(PlanVersion.version_id == plan_version_id)
        )
        return result.scalars().first()

    async def get_plan_version_plan(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
    ) -> tuple[PlanVersion, LessonPlan] | None:
        result = await db.execute(
            select(PlanVersion, LessonPlan)
            .join(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
            .where(PlanVersion.version_id == plan_version_id)
        )
        row = result.first()
        return cast(tuple[PlanVersion, LessonPlan] | None, row)

    async def list_plan_version_plans_by_ids(
        self,
        db: AsyncSession,
        plan_version_ids: Sequence[str],
    ) -> list[tuple[PlanVersion, LessonPlan]]:
        if not plan_version_ids:
            return []
        result = await db.execute(
            select(PlanVersion, LessonPlan)
            .join(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
            .where(PlanVersion.version_id.in_(plan_version_ids))
        )
        return cast(list[tuple[PlanVersion, LessonPlan]], list(result.all()))

    async def save_experiment(self, db: AsyncSession, experiment: Experiment) -> Experiment:
        db.add(experiment)
        await db.commit()
        await db.refresh(experiment)
        return experiment

    async def update_experiment(self, db: AsyncSession, experiment: Experiment) -> Experiment:
        db.add(experiment)
        await db.commit()
        await db.refresh(experiment)
        return experiment

    async def is_workspace_owned_by_teacher(
        self,
        *,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        teacher_id: uuid.UUID,
    ) -> bool:
        """Single-row existence check for ``(workspace_id, teacher_id)``.

        Used by ``ExperimentAuthorization`` to gate per-id reads. Returns
        ``True`` iff ``workspace_id`` exists AND is owned by ``teacher_id``.
        """
        result = await db.execute(
            select(TeacherWorkspace.id).where(
                TeacherWorkspace.id == workspace_id,
                TeacherWorkspace.teacher_id == teacher_id,
            )
        )
        return result.scalar_one_or_none() is not None

    async def get_experiment(
        self,
        db: AsyncSession,
        experiment_id: str,
    ) -> Experiment | None:
        result = await db.execute(
            select(Experiment).where(Experiment.experiment_id == experiment_id)
        )
        return result.scalars().first()

    async def list_experiments_by_public_ids(
        self,
        db: AsyncSession,
        experiment_ids: Sequence[str],
    ) -> list[Experiment]:
        """Batch variant: one ``WHERE experiment_id IN (...)`` query."""
        if not experiment_ids:
            return []
        result = await db.execute(
            select(Experiment).where(Experiment.experiment_id.in_(experiment_ids))
        )
        return list(result.scalars().all())

    async def get_experiment_for_workspace_plan(
        self,
        db: AsyncSession,
        *,
        teacher_workspace_id: uuid.UUID,
        plan_version_id: str,
    ) -> Experiment | None:
        result = await db.execute(
            select(Experiment).where(
                Experiment.teacher_workspace_id == teacher_workspace_id,
                Experiment.plan_version_id == plan_version_id,
            )
        )
        return result.scalars().first()

    async def get_experiment_for_workspace_lesson(
        self,
        db: AsyncSession,
        *,
        teacher_workspace_id: uuid.UUID,
        lesson_period_id: uuid.UUID,
    ) -> Experiment | None:
        """The experiment for a (workspace, lesson) — the new idempotency key.

        The plan is authored inside the experiment afterwards, so the lesson (not
        the plan) identifies the experiment.
        """
        result = await db.execute(
            select(Experiment).where(
                Experiment.teacher_workspace_id == teacher_workspace_id,
                Experiment.lesson_period_id == lesson_period_id,
            )
        )
        return result.scalars().first()

    async def set_experiment_plan_version(
        self,
        db: AsyncSession,
        experiment: Experiment,
        plan_version_id: str,
    ) -> Experiment:
        """Bind the experiment's own (freshly authored) plan version."""
        experiment.plan_version_id = plan_version_id
        db.add(experiment)
        await db.commit()
        await db.refresh(experiment)
        return experiment

    async def list_experiments(
        self,
        db: AsyncSession,
        *,
        filters: ExperimentListFilters,
    ) -> Sequence[Experiment]:
        stmt = (
            select(Experiment)
            .join(TeacherWorkspace, Experiment.teacher_workspace_id == TeacherWorkspace.id)
            .order_by(Experiment.created_at.desc())
        )
        if filters.workspace_id is not None:
            stmt = stmt.where(Experiment.teacher_workspace_id == filters.workspace_id)
        if filters.plan_version_id is not None:
            stmt = stmt.where(Experiment.plan_version_id == filters.plan_version_id)
        if filters.teacher_id is not None:
            stmt = stmt.where(TeacherWorkspace.teacher_id == filters.teacher_id)
        if filters.experiment_code is not None:
            stmt = stmt.where(
                Experiment.experiment_code.ilike(f"%{filters.experiment_code.strip()}%")
            )
        if filters.hypothesis is not None or filters.status is not None:
            # LEFT join so experiments with no execution yet (created/eligible) survive.
            stmt = stmt.outerjoin(
                ExperimentExecution,
                ExperimentExecution.experiment_db_id == Experiment.id,
            )
            exec_conditions = []
            if filters.hypothesis is not None:
                exec_conditions.append(ExperimentExecution.hypothesis == filters.hypothesis.value)
            if filters.status is not None:
                exec_conditions.append(ExperimentExecution.status == filters.status)
            match = and_(*exec_conditions)
            if filters.status is None:
                # Lane discovery (hypothesis-only): also keep not-yet-run experiments
                # visible so a researcher can find one and start that hypothesis. An
                # explicit status filter stays strict (no un-run experiments).
                match = or_(match, ExperimentExecution.id.is_(None))
            stmt = stmt.where(match)
        result = await db.execute(stmt.limit(filters.limit))
        return result.scalars().unique().all()

    async def evaluation_modes_for_experiments(
        self, db: AsyncSession, experiment_db_ids: Sequence[uuid.UUID]
    ) -> dict[uuid.UUID, str]:
        """Per-experiment evaluation mode derived from its ratings.

        ``synthetic`` (rated only by synthetic raters), ``live`` (only real raters), or
        ``mixed``. Experiments with no ratings are absent from the result. Synthetic
        ratings are flagged ``notes.synthetic == true`` by the synthetic rater.
        """
        if not experiment_db_ids:
            return {}
        synth_marker = EvaluationRating.notes["synthetic"].astext == "true"
        rows = await db.execute(
            select(
                ExperimentExecution.experiment_db_id,
                func.bool_or(synth_marker).label("has_synth"),
                func.bool_or(
                    EvaluationRating.notes["synthetic"].astext.is_distinct_from("true")
                ).label("has_live"),
            )
            .select_from(EvaluationRating)
            .join(EvaluationPacket, EvaluationRating.evaluation_packet_db_id == EvaluationPacket.id)
            .join(
                ExperimentExecution,
                EvaluationPacket.execution_db_id == ExperimentExecution.id,
            )
            .where(ExperimentExecution.experiment_db_id.in_(experiment_db_ids))
            .group_by(ExperimentExecution.experiment_db_id)
        )
        modes: dict[uuid.UUID, str] = {}
        for experiment_db_id, has_synth, has_live in rows.all():
            if has_synth and has_live:
                modes[experiment_db_id] = "mixed"
            elif has_synth:
                modes[experiment_db_id] = "synthetic"
            elif has_live:
                modes[experiment_db_id] = "live"
        return modes

    async def get_experiment_by_db_id(
        self,
        db: AsyncSession,
        experiment_db_id: uuid.UUID,
    ) -> Experiment | None:
        result = await db.execute(select(Experiment).where(Experiment.id == experiment_db_id))
        return result.scalars().first()

    async def save_execution(
        self,
        db: AsyncSession,
        execution: ExperimentExecution,
    ) -> ExperimentExecution:
        db.add(execution)
        await db.commit()
        await db.refresh(execution)
        return execution

    async def save_focal_case(
        self,
        db: AsyncSession,
        focal_case: ExperimentFocalCase,
    ) -> ExperimentFocalCase:
        db.add(focal_case)
        await db.commit()
        await db.refresh(focal_case)
        return focal_case

    async def save_packets(
        self,
        db: AsyncSession,
        *,
        packets: list[EvaluationPacket],
    ) -> list[EvaluationPacket]:
        db.add_all(packets)
        await db.commit()
        for packet in packets:
            await db.refresh(packet)
        return packets

    async def delete_packets(
        self,
        db: AsyncSession,
        *,
        packet_ids: list[uuid.UUID],
    ) -> None:
        if not packet_ids:
            return
        # Ratings reference packets via FK. A re-export replaces a packet set (e.g.
        # after regeneration, or when a condition leaves the rater queue), so clear
        # the dependent ratings first — they belong to the replaced packet and are
        # stale once it is gone. Without this the delete hits a FK violation.
        await db.execute(
            delete(EvaluationRating).where(EvaluationRating.evaluation_packet_db_id.in_(packet_ids))
        )
        result = await db.execute(
            select(EvaluationPacket).where(EvaluationPacket.id.in_(packet_ids))
        )
        for packet in result.scalars().all():
            await db.delete(packet)
        await db.commit()

    async def update_execution(self, db: AsyncSession, execution: ExperimentExecution) -> None:
        db.add(execution)
        await db.commit()
        await db.refresh(execution)

    async def get_execution(
        self,
        db: AsyncSession,
        execution_id: str,
    ) -> ExperimentExecution | None:
        result = await db.execute(
            select(ExperimentExecution).where(ExperimentExecution.execution_id == execution_id)
        )
        return result.scalars().first()

    async def get_execution_by_db_id(
        self,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
    ) -> ExperimentExecution | None:
        result = await db.execute(
            select(ExperimentExecution).where(ExperimentExecution.id == execution_db_id)
        )
        return result.scalars().first()

    async def list_executions_for_experiment(
        self,
        db: AsyncSession,
        experiment_db_id: uuid.UUID,
    ) -> list[ExperimentExecution]:
        result = await db.execute(
            select(ExperimentExecution)
            .where(ExperimentExecution.experiment_db_id == experiment_db_id)
            .order_by(ExperimentExecution.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_executions_for_experiments(
        self,
        db: AsyncSession,
        experiment_db_ids: Sequence[uuid.UUID],
    ) -> list[ExperimentExecution]:
        """Batch variant: one ``WHERE experiment_db_id IN (...)`` query."""
        if not experiment_db_ids:
            return []
        result = await db.execute(
            select(ExperimentExecution)
            .where(ExperimentExecution.experiment_db_id.in_(experiment_db_ids))
            .order_by(ExperimentExecution.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_condition_runs(
        self,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
    ) -> list[ExperimentConditionRun]:
        result = await db.execute(
            select(ExperimentConditionRun)
            .where(ExperimentConditionRun.execution_db_id == execution_db_id)
            .order_by(ExperimentConditionRun.created_at.asc())
        )
        return list(result.scalars().all())

    async def list_condition_runs_for_executions(
        self,
        db: AsyncSession,
        execution_db_ids: Sequence[uuid.UUID],
    ) -> list[ExperimentConditionRun]:
        """Batch variant: one ``WHERE execution_db_id IN (...)`` query."""
        if not execution_db_ids:
            return []
        result = await db.execute(
            select(ExperimentConditionRun)
            .where(ExperimentConditionRun.execution_db_id.in_(execution_db_ids))
            .order_by(ExperimentConditionRun.created_at.asc())
        )
        return list(result.scalars().all())

    async def list_focal_cases(
        self,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
    ) -> list[ExperimentFocalCase]:
        result = await db.execute(
            select(ExperimentFocalCase)
            .where(ExperimentFocalCase.execution_db_id == execution_db_id)
            .order_by(ExperimentFocalCase.created_at.asc())
        )
        return list(result.scalars().all())

    async def list_packets(
        self,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
    ) -> list[EvaluationPacket]:
        result = await db.execute(
            select(EvaluationPacket)
            .where(EvaluationPacket.execution_db_id == execution_db_id)
            .order_by(EvaluationPacket.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_packets_for_executions(
        self,
        db: AsyncSession,
        execution_db_ids: Sequence[uuid.UUID],
    ) -> list[EvaluationPacket]:
        """Batch variant: one ``WHERE execution_db_id IN (...)`` query."""
        if not execution_db_ids:
            return []
        result = await db.execute(
            select(EvaluationPacket)
            .where(EvaluationPacket.execution_db_id.in_(execution_db_ids))
            .order_by(EvaluationPacket.created_at.desc())
        )
        return list(result.scalars().all())

    async def next_attempt_number(
        self,
        db: AsyncSession,
        *,
        experiment_db_id: uuid.UUID,
        hypothesis: Hypothesis,
    ) -> int:
        result = await db.execute(
            select(func.coalesce(func.max(ExperimentExecution.attempt_number), 0)).where(
                ExperimentExecution.experiment_db_id == experiment_db_id,
                ExperimentExecution.hypothesis == hypothesis.value,
            )
        )
        return int(result.scalar() or 0) + 1

    async def next_experiment_code_sequence(
        self,
        db: AsyncSession,
        *,
        code_prefix: str,
    ) -> int:
        result = await db.execute(
            select(Experiment.experiment_code).where(
                Experiment.experiment_code.like(f"{code_prefix}-%")
            )
        )
        sequences = []
        for value in result.scalars().all():
            try:
                sequences.append(int(value.rsplit("-", 1)[-1]))
            except (TypeError, ValueError):
                continue
        return (max(sequences) if sequences else 0) + 1

    async def list_all_learners_for_class(
        self,
        db: AsyncSession,
        *,
        class_id: uuid.UUID,
    ) -> list[LearnerProfile]:
        result = await db.execute(
            select(LearnerProfile)
            .where(LearnerProfile.class_id == class_id)
            .order_by(LearnerProfile.full_name.asc())
        )
        return list(result.scalars().all())

    async def count_learners_for_class(
        self,
        db: AsyncSession,
        *,
        class_id: uuid.UUID,
    ) -> int:
        result = await db.execute(
            select(func.count(LearnerProfile.student_id)).where(LearnerProfile.class_id == class_id)
        )
        return int(result.scalar() or 0)

    async def count_learners_per_class(
        self,
        db: AsyncSession,
        *,
        class_ids: Sequence[uuid.UUID],
    ) -> dict[uuid.UUID, int]:
        if not class_ids:
            return {}
        result = await db.execute(
            select(LearnerProfile.class_id, func.count(LearnerProfile.student_id))
            .where(LearnerProfile.class_id.in_(class_ids))
            .group_by(LearnerProfile.class_id)
        )
        return {row[0]: int(row[1]) for row in result.all()}

    async def count_diagnostics_for_class_plan(
        self,
        db: AsyncSession,
        *,
        class_id: uuid.UUID,
        plan_version_id: str,
    ) -> int:
        result = await db.execute(
            select(func.count(ExitTicketSubmission.id))
            .join(
                LearnerProfile,
                LearnerProfile.student_id == ExitTicketSubmission.student_id,
            )
            .where(
                LearnerProfile.class_id == class_id,
                ExitTicketSubmission.plan_version_id == plan_version_id,
            )
        )
        return int(result.scalar() or 0)

    async def count_diagnostics_per_class_plan(
        self,
        db: AsyncSession,
        *,
        pairs: Sequence[tuple[uuid.UUID, str]],
    ) -> dict[tuple[uuid.UUID, str], int]:
        """Batch variant: counts grouped by ``(class_id, plan_version_id)``.

        Implementation pre-filters by the union of class_ids and
        plan_version_ids (loose superset that the planner reduces via the
        single-col indexes), groups, then post-filters to the requested
        pairs in Python. Avoids ``(col1, col2) IN (...)`` syntax for
        SQLAlchemy/Postgres compatibility.
        """
        if not pairs:
            return {}
        class_ids = {pair[0] for pair in pairs}
        plan_version_ids = {pair[1] for pair in pairs}
        result = await db.execute(
            select(
                LearnerProfile.class_id,
                ExitTicketSubmission.plan_version_id,
                func.count(ExitTicketSubmission.id),
            )
            .join(
                LearnerProfile,
                LearnerProfile.student_id == ExitTicketSubmission.student_id,
            )
            .where(
                LearnerProfile.class_id.in_(class_ids),
                ExitTicketSubmission.plan_version_id.in_(plan_version_ids),
            )
            .group_by(LearnerProfile.class_id, ExitTicketSubmission.plan_version_id)
        )
        requested = set(pairs)
        return {
            (row[0], row[1]): int(row[2]) for row in result.all() if (row[0], row[1]) in requested
        }

    async def latest_diagnostic_for_learner(
        self,
        db: AsyncSession,
        *,
        student_id: str,
        plan_version_id: str,
    ) -> ExitTicketSubmission | None:
        result = await db.execute(
            select(ExitTicketSubmission)
            .where(
                ExitTicketSubmission.student_id == student_id,
                ExitTicketSubmission.plan_version_id == plan_version_id,
            )
            .order_by(ExitTicketSubmission.created_at.desc())
        )
        return result.scalars().first()

    async def latest_diagnostic_per_student(
        self,
        db: AsyncSession,
        *,
        student_ids: Sequence[str],
        plan_version_id: str,
    ) -> dict[str, ExitTicketSubmission]:
        """Batch variant: one query returns the LATEST diagnostic per student.

        Uses ``DISTINCT ON (student_id) ... ORDER BY student_id, created_at DESC``
        — Postgres-specific but the existing migration target. Retires the
        per-learner loop in ``list_focal_learner_candidates``. Returns a
        ``{student_id: ExitTicketSubmission}`` map so callers can do a single
        dict lookup per learner.
        """
        if not student_ids:
            return {}
        result = await db.execute(
            select(ExitTicketSubmission)
            .where(
                ExitTicketSubmission.student_id.in_(student_ids),
                ExitTicketSubmission.plan_version_id == plan_version_id,
            )
            .order_by(
                ExitTicketSubmission.student_id,
                ExitTicketSubmission.created_at.desc(),
            )
            .distinct(ExitTicketSubmission.student_id)
        )
        return {row.student_id: row for row in result.scalars().all()}

    async def get_latest_class_level_artefact(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        approved_only: bool = False,
    ) -> Artefact | None:
        query = select(Artefact).where(
            Artefact.artefact_type == ArtefactType.POST_CLASS_REVIEW_PACK.value,
            Artefact.scope == ArtefactScope.CLASS_LEVEL.value,
            Artefact.plan_version_id == plan_version_id,
        )
        if approved_only:
            query = query.where(Artefact.review_status == ArtefactReviewStatus.APPROVED)
        result = await db.execute(query.order_by(Artefact.created_at.desc()))
        return result.scalars().first()

    async def latest_class_level_artefacts_per_plan_version(
        self,
        db: AsyncSession,
        *,
        plan_version_ids: Sequence[str],
        approved_only: bool = False,
    ) -> dict[str, Artefact]:
        """One query returning the latest class-level artefact per plan_version_id.

        ``DISTINCT ON (plan_version_id) ... ORDER BY plan_version_id,
        created_at DESC`` — Postgres-specific but matches the existing
        runtime target.
        """
        if not plan_version_ids:
            return {}
        query = select(Artefact).where(
            Artefact.artefact_type == ArtefactType.POST_CLASS_REVIEW_PACK.value,
            Artefact.scope == ArtefactScope.CLASS_LEVEL.value,
            Artefact.plan_version_id.in_(plan_version_ids),
        )
        if approved_only:
            query = query.where(Artefact.review_status == ArtefactReviewStatus.APPROVED)
        result = await db.execute(
            query.order_by(Artefact.plan_version_id, Artefact.created_at.desc()).distinct(
                Artefact.plan_version_id
            )
        )
        return {row.plan_version_id: row for row in result.scalars().all()}

    async def get_artefact(
        self,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact | None:
        result = await db.execute(select(Artefact).where(Artefact.artefact_id == artefact_id))
        return result.scalars().first()

    async def list_artefacts_by_ids(
        self,
        db: AsyncSession,
        artefact_ids: Sequence[str],
    ) -> list[Artefact]:
        if not artefact_ids:
            return []
        result = await db.execute(select(Artefact).where(Artefact.artefact_id.in_(artefact_ids)))
        return list(result.scalars().all())

    async def current_artefacts_by_condition_run(
        self,
        db: AsyncSession,
        run_ids: Sequence[str],
    ) -> dict[str, Artefact]:
        """Map each condition-run business id to its CURRENT pack artefact.

        Resolves via the single stored link — ``Artefact.experiment_condition_run_id``
        (an output points back at the run that produced it). 1-or-many-safe: when a
        run owns several artefact versions (e.g. a regenerated C4 pack), the approved
        one wins, else the latest. One query for the whole set (no N+1 over runs).
        """
        ids = [run_id for run_id in run_ids if run_id]
        if not ids:
            return {}
        result = await db.execute(
            select(Artefact)
            .where(Artefact.experiment_condition_run_id.in_(ids))
            .order_by(Artefact.created_at.asc())
        )
        by_run: dict[str, list[Artefact]] = defaultdict(list)
        for artefact in result.scalars().all():
            run_id = artefact.experiment_condition_run_id
            if run_id is not None:
                by_run[run_id].append(artefact)
        chosen: dict[str, Artefact] = {}
        for run_id, artefacts in by_run.items():
            approved = [
                a for a in artefacts if a.review_status == ArtefactReviewStatus.APPROVED.value
            ]
            chosen[run_id] = (approved or artefacts)[-1]
        return chosen

    async def current_artefact_for_condition_run(
        self,
        db: AsyncSession,
        run_id: str,
    ) -> Artefact | None:
        """The single current pack artefact for one condition run (see bulk variant)."""
        return (await self.current_artefacts_by_condition_run(db, [run_id])).get(run_id)

    async def set_artefact_review_status(
        self,
        db: AsyncSession,
        *,
        artefact_id: str,
        review_status: ArtefactReviewStatus,
        reviewed_by: str | None,
    ) -> Artefact | None:
        """Drive a C4 artefact through its teacher gate from a governance decision."""
        artefact = await self.get_artefact(db, artefact_id)
        if artefact is None:
            return None
        artefact.review_status = review_status
        artefact.reviewed_at = utc_now()
        artefact.reviewed_by = reviewed_by
        await db.commit()
        await db.refresh(artefact)
        return artefact

    # --- Investigations (multi-lesson study object) ---

    async def save_investigation(
        self, db: AsyncSession, investigation: Investigation
    ) -> Investigation:
        db.add(investigation)
        await db.commit()
        await db.refresh(investigation)
        return investigation

    async def get_investigation(
        self, db: AsyncSession, investigation_id: str
    ) -> Investigation | None:
        result = await db.execute(
            select(Investigation).where(Investigation.investigation_id == investigation_id)
        )
        return result.scalars().first()

    async def list_investigations(
        self,
        db: AsyncSession,
        *,
        teacher_workspace_id: uuid.UUID | None = None,
    ) -> Sequence[Investigation]:
        stmt = select(Investigation).order_by(Investigation.created_at.desc())
        if teacher_workspace_id is not None:
            stmt = stmt.where(Investigation.teacher_workspace_id == teacher_workspace_id)
        result = await db.execute(stmt)
        return result.scalars().all()

    async def next_investigation_code_sequence(self, db: AsyncSession) -> int:
        result = await db.execute(select(Investigation.investigation_code))
        sequences = []
        for value in result.scalars().all():
            try:
                sequences.append(int(value.rsplit("-", 1)[-1]))
            except (TypeError, ValueError):
                continue
        return (max(sequences) if sequences else 0) + 1

    async def replace_investigation_lessons(
        self,
        db: AsyncSession,
        *,
        investigation_db_id: uuid.UUID,
        lesson_period_ids: list[uuid.UUID],
    ) -> None:
        await db.execute(
            delete(InvestigationLesson).where(
                InvestigationLesson.investigation_db_id == investigation_db_id
            )
        )
        for position, lesson_period_id in enumerate(lesson_period_ids):
            db.add(
                InvestigationLesson(
                    investigation_db_id=investigation_db_id,
                    lesson_period_id=lesson_period_id,
                    position=position,
                )
            )
        await db.commit()

    async def list_investigation_lessons(
        self, db: AsyncSession, investigation_db_id: uuid.UUID
    ) -> Sequence[InvestigationLesson]:
        result = await db.execute(
            select(InvestigationLesson)
            .where(InvestigationLesson.investigation_db_id == investigation_db_id)
            .order_by(InvestigationLesson.position.asc())
        )
        return result.scalars().all()

    async def get_investigation_for_lesson_period(
        self,
        db: AsyncSession,
        *,
        lesson_period_id: uuid.UUID,
        teacher_workspace_id: uuid.UUID | None = None,
    ) -> Investigation | None:
        """Return the investigation whose scope includes this lesson — an experiment's parent.

        Returns the most recent matching investigation (a lesson can in principle sit in
        more than one study); ``None`` if the lesson belongs to no investigation.
        """
        stmt = (
            select(Investigation)
            .join(
                InvestigationLesson,
                InvestigationLesson.investigation_db_id == Investigation.id,
            )
            .where(InvestigationLesson.lesson_period_id == lesson_period_id)
            .order_by(Investigation.created_at.desc())
        )
        if teacher_workspace_id is not None:
            stmt = stmt.where(Investigation.teacher_workspace_id == teacher_workspace_id)
        result = await db.execute(stmt)
        return result.scalars().first()

    async def list_under_study_lesson_period_ids(
        self, db: AsyncSession, *, teacher_workspace_id: uuid.UUID
    ) -> set[uuid.UUID]:
        """Lesson_period ids belonging to an active investigation in this workspace."""
        result = await db.execute(
            select(InvestigationLesson.lesson_period_id)
            .join(Investigation, Investigation.id == InvestigationLesson.investigation_db_id)
            .where(Investigation.teacher_workspace_id == teacher_workspace_id)
            .where(Investigation.status == InvestigationStatus.ACTIVE)
        )
        return set(result.scalars().all())

    # --- C4 teacher-governance decisions ---

    async def save_c4_governance_decision(
        self, db: AsyncSession, decision: C4GovernanceDecision
    ) -> C4GovernanceDecision:
        db.add(decision)
        await db.commit()
        await db.refresh(decision)
        return decision

    async def list_c4_governance_decisions(
        self, db: AsyncSession, *, experiment_db_ids: list[uuid.UUID]
    ) -> list[C4GovernanceDecision]:
        if not experiment_db_ids:
            return []
        result = await db.execute(
            select(C4GovernanceDecision)
            .where(C4GovernanceDecision.experiment_db_id.in_(experiment_db_ids))
            .order_by(C4GovernanceDecision.created_at.asc())
        )
        return list(result.scalars().all())
