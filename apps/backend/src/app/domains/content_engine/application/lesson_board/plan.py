"""The lesson's plan as the board shows it: its steps, and the steps a newer version changed."""

from __future__ import annotations

from dataclasses import dataclass

from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanStepView, SessionPlanView

from app.domains.artefacts.types.lesson_plan.domain.current_version import VersionStanding
from app.domains.content_engine.application.lesson_board.text import short

SUMMARY_CHARS = 80
DETAIL_CHARS = 300


@dataclass(frozen=True)
class PlanVersionRecord:
    """One version of the lesson's plan, as stored."""

    standing: VersionStanding
    #: The plan's own title, for a version whose body names none.
    plan_title: str | None
    body: SessionPlanView

    @property
    def version_id(self) -> str:
        return self.standing.version_id

    def step_ids(self) -> set[str]:
        return {step.step_id for step in self.body.steps}


@dataclass(frozen=True)
class BoardStep:
    step_id: str
    kind: str
    title: str | None
    summary: str | None
    minutes: int | None
    detail: str | None


@dataclass(frozen=True)
class BoardPlan:
    version_id: str
    status: str
    title: str | None
    objective: str | None
    #: The steps' minutes added up; none while a step has no minutes.
    minutes: int | None
    steps: list[BoardStep]


def _first_activity(step: SessionPlanStepView) -> str:
    for activity in step.activities:
        what = activity.get("what")
        if isinstance(what, str) and what.strip():
            return what
    return ""


def board_step(step: SessionPlanStepView) -> BoardStep:
    """A step with one short line for its column and fuller text for reviewing the plan."""
    summary = short(step.content or _first_activity(step), SUMMARY_CHARS)
    detail = short(" ".join(text for text in (step.content, step.note) if text), DETAIL_CHARS)
    return BoardStep(
        step_id=step.step_id,
        kind=step.step_kind,
        title=step.title,
        summary=summary or None,
        minutes=step.estimated_minutes,
        detail=detail or None,
    )


def _minutes(steps: list[SessionPlanStepView]) -> int | None:
    known = [step.estimated_minutes for step in steps if step.estimated_minutes is not None]
    return sum(known) if steps and len(known) == len(steps) else None


def board_plan(version: PlanVersionRecord) -> BoardPlan:
    body = version.body
    objectives = [o.objective_text for o in body.lesson_plan_objectives if o.objective_text]
    return BoardPlan(
        version_id=version.version_id,
        status=version.standing.status.value,
        title=body.title or version.plan_title,
        objective="; ".join(objectives) or None,
        minutes=_minutes(body.steps),
        steps=[board_step(step) for step in body.steps],
    )


_Taught = tuple[str | None, str | None, int | None, list[JsonObject]]


def _what_is_taught(step: SessionPlanStepView) -> _Taught:
    return step.title, step.content, step.estimated_minutes, step.activities


def changed_steps(made_from: PlanVersionRecord, current: PlanVersionRecord) -> list[str]:
    """The current plan's steps that differ from the version a material was made from.

    A step only the current version has counts as changed.
    """
    before = {step.step_id: _what_is_taught(step) for step in made_from.body.steps}
    return [
        step.step_id
        for step in current.body.steps
        if before.get(step.step_id) != _what_is_taught(step)
    ]
