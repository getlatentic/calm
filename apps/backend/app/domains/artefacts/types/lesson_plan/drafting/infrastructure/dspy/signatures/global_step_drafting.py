import dspy

from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import GlobalStepSet


class GenerateGlobalStepsSignature(dspy.Signature):
    """Write lesson-wide intro and evaluation steps around drafted core steps."""

    scope_context = dspy.InputField(
        desc=(
            "Lesson scope as a self-describing context envelope with keys "
            "_context_name, purpose, shape, field_meanings, and scope."
        )
    )
    curriculum_context = dspy.InputField(
        desc=(
            "Curriculum and scheme context as a self-describing context envelope "
            "with keys _context_name, purpose, shape, field_meanings, and curriculum."
        )
    )
    lesson_objectives = dspy.InputField(
        desc="Resolved lesson-plan objectives created from the compressed KC plan."
    )
    core_steps = dspy.InputField(desc="The generated core steps for the lesson objectives.")
    evidence_summaries = dspy.InputField(
        desc="Summaries of the evidence bundles used for the core steps."
    )
    assessment_items = dspy.InputField(
        desc="Pre-designed assessment items used for the final evaluation step."
    )
    prior_violations = dspy.InputField(
        desc="Semantic violations from the PREVIOUS attempt's global steps (empty on "
        "the first attempt). If non-empty, FIX every one — e.g. remove any mention "
        "of ungrounded materials like 'worksheet' or 'answer key'."
    )

    global_steps: GlobalStepSet = dspy.OutputField(
        desc=(
            "Return exactly one intro step and one evaluation step. "
            "Evaluation must cover every taught lesson objective. "
            "Build the evaluation ONLY from the provided assessment_items and the "
            "curriculum instructional_materials. Do NOT invent or mention ungrounded "
            "materials/aids such as 'worksheet', 'answer key', 'attached', or "
            "'response cards' unless that exact material is listed in the curriculum "
            "instructional_materials."
        )
    )
