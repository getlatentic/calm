"""Persistence-neutral records used by experiment application commands."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Protocol

from app.domains.experiments.domain.types import ExperimentLifecycleStatus


class ExperimentAdministrationRecord(Protocol):
    """Mutable experiment fields used by administration commands."""

    experiment_id: str
    teacher_workspace_id: uuid.UUID
    lesson_period_id: uuid.UUID | None
    plan_version_id: str | None
    focal_learner_ids: list[str] | None
    lifecycle_status: ExperimentLifecycleStatus
    ended_at: datetime | None
    ended_by: str | None
    is_sandbox: bool


class ExperimentPlanBindingRecord(Protocol):
    """Mutable experiment fields required to bind a lesson-plan version."""

    experiment_id: str
    lesson_period_id: uuid.UUID | None
    plan_version_id: str | None


class PlanVersionBindingRecord(Protocol):
    """Plan-version identity needed before an experiment binding is staged."""

    version_id: str
    plan_id: str


class LessonPlanBindingRecord(Protocol):
    """Plan identity and lesson ownership used to validate a binding."""

    plan_id: str
    lesson_period_id: uuid.UUID
