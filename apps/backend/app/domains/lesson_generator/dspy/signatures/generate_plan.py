import dspy

from app.domains.lesson_generator.schemas.plan_ir import PlanIRContent


class GenerateLessonPlanSignature(dspy.Signature):
    """Generate a lesson plan and Plan IR grounded in curriculum and references."""

    session_context = dspy.InputField(
        desc="Session details: subject, track, grade, term, week, topic, subtopic, objectives."
    )
    curriculum_context = dspy.InputField(
        desc="Curriculum topic and general objectives, including session objectives."
    )
    reference_context = dspy.InputField(
        desc="Reference textbook or notes metadata relevant to the session."
    )
    constraints = dspy.InputField(
        desc="Constraints: time budget, pedagogy preferences, language level."
    )
    schema_hint = dspy.InputField(
        desc="Plan IR JSON schema summary that output must follow exactly."
    )

    lesson_plan_markdown: str = dspy.OutputField(
        desc=(
            "Detailed lesson plan in Markdown with timing, objectives, key terms, "
            "materials, step-by-step activities, differentiation, checks for understanding, "
            "and exit ticket."
        )
    )
    plan_ir_content: PlanIRContent = dspy.OutputField(
        desc=(
            "Plan IR content fields. CRITICAL: 'steps' must contain 'items' list with "
            "structured content blocks (explanation, visual, worked_example, practice) "
            "instead of just a text summary."
        )
    )
