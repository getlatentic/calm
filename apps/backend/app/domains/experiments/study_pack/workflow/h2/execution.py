"""Inputs required to run one H2 experiment."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import ClassVar

from app.domains.experiments.domain.types import Hypothesis
from app.shared.session_plan_view import SessionPlanView

from ...conditions.study_design import StudyDesignConfig
from ...request.schemas import ObjectiveLearnerState, SessionSignals
from ...request.sources import LessonSources
from ...section.schemas import StudyPackSectionOutput


@dataclass(frozen=True)
class H2ExecutionContext:
    """Lesson and approved-base data shared by every learner in an H2 execution."""

    execution_db_id: uuid.UUID
    execution_id: str
    experiment_id: str
    lesson_id: str
    plan_version_id: str
    session_plan: SessionPlanView
    base_sections: list[StudyPackSectionOutput]
    base_pack_id: str
    study_config: StudyDesignConfig
    sources: LessonSources


@dataclass(frozen=True)
class H2LearnerContext:
    """State belonging to one focal learner in an H2 execution."""

    focal_learner_id: str
    focal_case_db_id: uuid.UUID
    learner_states: dict[str, ObjectiveLearnerState]
    session_signals: SessionSignals | None = None


@dataclass(frozen=True)
class H2ExperimentInput:
    """Run P0/P1 for every selected focal learner."""

    hypothesis: ClassVar[Hypothesis] = Hypothesis.H2
    execution: H2ExecutionContext
    learners: tuple[H2LearnerContext, ...]
