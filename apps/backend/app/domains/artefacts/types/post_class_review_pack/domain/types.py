from __future__ import annotations

from dataclasses import dataclass

from app.domains.artefacts.types.post_class_review_pack.schemas import (
    ReviewPackStepStatus,
    ReviewPackStepType,
)
from app.shared.session_plan_view import LessonPlanObjectiveView, SessionPlanStepView


@dataclass(frozen=True)
class SelectedReviewPackStep:
    source_step: SessionPlanStepView
    lesson_objective: LessonPlanObjectiveView | None
    status: ReviewPackStepStatus
    instructional_type: str
    step_type: ReviewPackStepType
