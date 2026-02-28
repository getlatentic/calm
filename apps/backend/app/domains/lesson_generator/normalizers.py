from __future__ import annotations

from typing import Any, Protocol


class _SessionContext(Protocol):
    session_id: str
    subject: str
    track: str
    grade: str
    term: str
    week: int
    topic: str
    subtopic: str
    duration_minutes: int
    session_objectives: list[str]
    general_objectives: list[str]


_ALLOWED_STEP_TYPES = {"explain", "example", "practice", "check", "review"}


def normalize_plan_ir(plan_ir: dict[str, Any], session_context: _SessionContext) -> dict[str, Any]:
    if not isinstance(plan_ir, dict):
        normalized: dict[str, Any] = {}
    else:
        normalized = dict(plan_ir)

    plan_id = f"LP-{session_context.session_id}"
    normalized["plan_id"] = plan_id
    normalized["session_id"] = session_context.session_id
    normalized["subject"] = session_context.subject
    normalized["track"] = session_context.track
    normalized["grade"] = session_context.grade
    normalized["term"] = session_context.term
    normalized["week"] = session_context.week
    normalized["topic"] = session_context.topic
    normalized["subtopic"] = session_context.subtopic

    objectives = normalized.get("objectives")
    if not isinstance(objectives, list) or not objectives:
        objectives = [
            obj
            for obj in (
                session_context.session_objectives
                or session_context.general_objectives
                or []
            )
            if isinstance(obj, str) and obj.strip()
        ]
    if not objectives:
        objectives = [f"Understand {session_context.subtopic}"]
    normalized["objectives"] = objectives

    normalized["steps"] = _normalize_steps(
        normalized.get("steps"),
        session_context=session_context,
        objectives=objectives,
    )

    for list_field in ["misconceptions", "assessments"]:
        value = normalized.get(list_field)
        if not isinstance(value, list):
            normalized[list_field] = []

    return normalized


def _normalize_steps(
    steps: Any,
    *,
    session_context: _SessionContext,
    objectives: list[str],
) -> list[dict[str, Any]]:
    normalized_steps: list[dict[str, Any]] = []
    if isinstance(steps, list):
        for index, raw_step in enumerate(steps):
            if isinstance(raw_step, dict):
                step = dict(raw_step)
            else:
                step = {}

            step_id = step.get("step_id") or f"step-{index + 1}"
            step_type = step.get("type")
            if step_type not in _ALLOWED_STEP_TYPES:
                step_type = "explain"
            title = step.get("title") or f"Step {index + 1}"
            content = step.get("content") or ""
            estimated = step.get("estimated_minutes")
            if not isinstance(estimated, int) or estimated < 1:
                estimated = 5

            step.update(
                {
                    "step_id": step_id,
                    "type": step_type,
                    "title": title,
                    "content": content,
                    "estimated_minutes": estimated,
                }
            )
            normalized_steps.append(step)

    if normalized_steps:
        return normalized_steps

    fallback_minutes = session_context.duration_minutes or 40
    overview = objectives[0] if objectives else f"Understand {session_context.subtopic}"
    return [
        {
            "step_id": "step-1",
            "type": "explain",
            "title": f"Introduce {session_context.subtopic}",
            "content": f"Overview and objectives: {overview}",
            "estimated_minutes": max(5, min(15, int(fallback_minutes / 2))),
        },
        {
            "step_id": "step-2",
            "type": "practice",
            "title": "Guided practice",
            "content": "Work through a guided example aligned to the objectives.",
            "estimated_minutes": max(5, min(15, int(fallback_minutes / 3))),
        },
        {
            "step_id": "step-3",
            "type": "check",
            "title": "Quick check",
            "content": "Assess understanding with short questions or prompts.",
            "estimated_minutes": max(5, min(10, int(fallback_minutes / 6))),
        },
    ]
