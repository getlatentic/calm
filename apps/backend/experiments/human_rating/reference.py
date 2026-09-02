"""The lesson as the teacher planned it, for a human rater.

Two views of one plan. The *common* reference is the whole lesson once per set. The
*objective-linked* reference is the part of the plan that treats one objective — its
step, the teacher's and learners' activities, the work set in class and the evaluation
questions that assess it — so a rater scoring that objective is not searching a long
plan for the relevant lines. The protocol asks for both.

Everything is in the teacher's words. The vocabulary is "teacher-planned": nothing here
claims to know what happened in the room.
"""

from __future__ import annotations

from typing import Any

from app.domains.artefacts.types.post_class_review_pack.application.request.source_content import (
    question_as_asked,
)

from .layout import RULE


def objectives(plan: dict[str, Any]) -> list[tuple[str, str]]:
    return [(o["lesson_objective_id"], o["objective_text"]) for o in plan["lesson_plan_objectives"]]


def lesson_reference_rows(plan: dict[str, Any]) -> list[tuple[str, str | list[str]]]:
    """The cover's key–value table: what the lesson is, and what it set out to teach."""
    return [
        ("Subject", _text(plan.get("subject"))),
        ("Class", _text(plan.get("grade"))),
        ("Term", _text(plan.get("term"))),
        ("Week", _text(plan.get("week"))),
        ("Topic", _text(plan.get("topic"))),
        ("Subtopic", _text(plan.get("subtopic"))),
        (
            "Curriculum target",
            [o["objective_text"] for o in plan.get("curriculum_objectives") or []],
        ),
    ]


def material_header(plan: dict[str, Any]) -> list[str]:
    """What a material is about, at the head of the material: topic, class, subject, week."""
    return [
        f"**Topic:** {_text(plan.get('topic'))} — {_text(plan.get('subtopic'))}  ",
        f"**Class:** {_text(plan.get('grade'))} · **Subject:** {_text(plan.get('subject'))} · "
        f"**Term:** {_text(plan.get('term'))} · **Week:** {_text(plan.get('week'))}",
        "",
        RULE,
        "",
    ]


def _text(value: Any) -> str:
    return str(value) if value not in (None, "") else "—"


def lesson_as_planned(plan: dict[str, Any]) -> list[str]:
    """How the teacher planned to teach it: objectives, presentation steps, evaluation.

    The section heading is the document's, not this module's: the two parts number their
    sections differently.
    """
    lines = ["**Learning objectives.** At the end of the lesson, students should be able to:", ""]
    lines += [f"{i}. {text}" for i, (_, text) in enumerate(objectives(plan), start=1)]
    lines.append("")
    if plan.get("entry_behaviour"):
        lines += ["**Previous knowledge.** Students have been taught:", ""]
        lines += [f"- {item}" for item in plan["entry_behaviour"]] + [""]
    if plan.get("instructional_materials"):
        lines += [f"**Instructional materials.** {'; '.join(plan['instructional_materials'])}", ""]
    lines += ["**Presentation.** In order:", ""]
    for index, step in enumerate(_core_steps(plan), start=1):
        lines.append(f"{index}. **{step['title']}** — {_narration(step)}")
        for activity in step.get("activities") or []:
            lines.append(f"   - The {activity['who']} {activity['what'].rstrip('.')}.")
        for task in _tasks(step):
            lines.append(f"   - Set for the students: {_indent(task)}")
    lines.append("")
    evaluation = _evaluation_items(plan)
    if evaluation:
        lines += ["**Evaluation.** The teacher's own questions:", ""]
        lines += [f"{i}. {_indent(q)}" for i, (_, q) in enumerate(evaluation, start=1)] + [""]
    return lines


def objective_reference(plan: dict[str, Any], objective_id: str) -> list[str]:
    """The teacher's plan for one objective, drawn from the same plan as the common view."""
    lines = ["**The teacher's plan for this objective**", ""]
    curriculum = next(
        (
            o.get("curriculum_objective_text")
            for o in plan["lesson_plan_objectives"]
            if o["lesson_objective_id"] == objective_id
        ),
        None,
    )
    if curriculum:
        lines += [f"*Curriculum target:* {curriculum}", ""]
    steps = [s for s in _core_steps(plan) if s.get("lesson_objective_id") == objective_id]
    if not steps:
        lines += ["*The plan has no step dedicated to this objective.*", ""]
    for step in steps:
        lines += [f"*Lesson step — {step['title']}.* {_narration(step)}", ""]
        activities = step.get("activities") or []
        if activities:
            lines += ["*Teacher and learner activities:*", ""]
            lines += [f"- The {a['who']} {a['what'].rstrip('.')}." for a in activities] + [""]
        tasks = _tasks(step)
        if tasks:
            lines += ["*Work set in class:*", ""]
            lines += [f"- {_indent(t)}" for t in tasks] + [""]
    questions = [q for oid, q in _evaluation_items(plan) if oid == objective_id]
    if questions:
        lines += ["*Evaluation questions for this objective:*", ""]
        lines += [f"{i}. {_indent(q)}" for i, q in enumerate(questions, start=1)] + [""]
    return lines


def _core_steps(plan: dict[str, Any]) -> list[dict[str, Any]]:
    return [s for s in plan["steps"] if s.get("step_kind") == "core"]


def _narration(step: dict[str, Any]) -> str:
    return " ".join(str(step.get("content") or "").split())


def _tasks(step: dict[str, Any]) -> list[str]:
    return [
        question_as_asked(str(b["question"]).strip())
        for b in step.get("blocks") or []
        if b.get("type") == "practice" and b.get("question")
    ]


def _evaluation_items(plan: dict[str, Any]) -> list[tuple[str, str]]:
    return [
        (str(b.get("lesson_objective_id") or ""), question_as_asked(str(b["question"]).strip()))
        for s in plan["steps"]
        if s.get("step_kind") == "evaluation"
        for b in s.get("blocks") or []
        if b.get("type") == "practice" and b.get("question")
    ]


def _indent(text: str) -> str:
    """A multi-line item stays inside its list entry when rendered."""
    return text.replace("\n", "\n   ")
