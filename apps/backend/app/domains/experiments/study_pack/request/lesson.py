"""Project condition-allowed lesson-level context into a generation request."""

from app.shared.session_plan_view import SessionPlanView

from ..conditions.policies import ConditionProfile
from .schemas import LessonContextForGeneration


def project_lesson_context(
    plan: SessionPlanView,
    profile: ConditionProfile,
) -> LessonContextForGeneration:
    """Return only the lesson-level fields allowed by the condition profile."""
    context = profile.context
    globals_allowed = context.include_global_lesson_context
    return LessonContextForGeneration(
        subject=plan.subject or "" if globals_allowed else "",
        grade_level=plan.grade or "" if globals_allowed else "",
        topic=plan.topic or "" if globals_allowed else "",
        subtopic=plan.subtopic if globals_allowed else None,
        term=plan.term if globals_allowed else None,
        week=plan.week if globals_allowed else None,
        curriculum_scope=plan.theme if globals_allowed else None,
        lesson_objectives=(
            [
                objective.objective_text
                for objective in plan.lesson_plan_objectives
                if objective.objective_text
            ]
            if context.include_lesson_objectives
            else []
        ),
        entry_behaviour=(
            [item for item in plan.entry_behaviour if item]
            if context.include_entry_behaviour
            else []
        ),
        instructional_materials=(
            [item for item in plan.instructional_materials if item]
            if context.include_materials
            else []
        ),
    )
