"""What one experiment execution is run against: its identity, and its lesson."""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.domains.artefacts.types.post_class_review_pack.application.request.sources import (
    LessonSources,
)
from app.shared.session_plan_view import SessionPlanView


@dataclass(frozen=True)
class ExperimentRun:
    """Identity of one execution — what saved runs and replay traces correlate against."""

    execution_db_id: uuid.UUID
    execution_id: str
    experiment_id: str
    plan_version_id: str


@dataclass(frozen=True)
class LessonUnderStudy:
    """The frozen lesson content every condition generates from."""

    session_plan: SessionPlanView
    sources: LessonSources
