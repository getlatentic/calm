"""The rules a lesson plan's content is checked against, in words a writer can follow.

Each rule is one the drafting-rules validator enforces; the validator is the authority, and
these are what a writer is told before it writes.
"""

from __future__ import annotations

from app.domains.artefacts.types.lesson_plan.drafting.validation.session_plan_rules import (
    MAX_LESSON_OBJECTIVES,
)

WRITING_RULES: tuple[str, ...] = (
    f"Define 1 to {MAX_LESSON_OBJECTIVES} lesson_plan_objectives. Each maps to one of the "
    "lesson's curriculum objectives by curriculum_objective_id.",
    "Each lesson objective has kc_type concept, procedure or representation, and a kc_focus. "
    "Objectives that share a kc_type differ in kc_focus.",
    "Write exactly one intro step, one core step for each lesson objective, and exactly one "
    "evaluation step, in that order.",
    "Every step has step_id, step_kind (intro, core or evaluation), title, content, "
    "estimated_minutes and activities; each activity has who (teacher or student) and what.",
    "Every student activity has sets_work: true when it gives the students work of their own, "
    "false when they take part in the teaching. A teacher activity has no sets_work.",
    "A core step names its lesson_objective_id and the same kc_type, and has an explanation block.",
    "Every block has an id that no other block in the plan uses, such as core1-b1.",
    "A concept core step has no worked_example block. A procedure or representation core step "
    "has worked_example and practice blocks.",
    "A core step's instructional_type follows its blocks: explain_example_practice with a "
    "worked_example block, explain_practice with practice but no worked_example, and "
    "explain_only otherwise.",
    "Only core steps carry lesson_objective_id or kc_type.",
    "The evaluation step has instructional_type check and holds only practice blocks, and "
    "every lesson objective has at least one practice block there with its "
    "lesson_objective_id.",
    "Keep the teacher's own words, order and timings wherever the document gives them.",
)
