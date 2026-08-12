"""Inputs required to run one H1 experiment."""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import ClassVar

from app.domains.experiments.domain.types import Hypothesis
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView

from ...conditions.study_design import StudyDesignConfig
from ...request.sources import LessonSources

ProgressSink = Callable[[JsonObject], None]


@dataclass(frozen=True)
class H1ExecutionContext:
    """Prepared lesson inputs shared by every condition in one H1 execution."""

    execution_db_id: uuid.UUID
    execution_id: str
    experiment_id: str
    lesson_id: str
    plan_version_id: str
    session_plan: SessionPlanView
    sources: LessonSources
    study_config: StudyDesignConfig


@dataclass(frozen=True)
class H1ExperimentInput:
    """Run the complete configured H1 condition family."""

    hypothesis: ClassVar[Hypothesis] = Hypothesis.H1
    execution: H1ExecutionContext
    on_progress: ProgressSink | None = None
