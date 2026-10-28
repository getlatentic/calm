"""Checks that look across the steps of a draft: a repeated question, a drawing the note lacks."""

from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.parts import Unit
from app.domains.content_engine.application.note_across_steps import repeated_questions
from app.domains.content_engine.application.slide_deck_checks import (
    slide_deck_checks,
    slide_figure_issues,
)
from app.domains.content_engine.domain.draft import Draft
from app.domains.content_engine.domain.lesson import LessonUnit
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView

DRAWING = "\\begin{tikzpicture}\n  \\draw (0,0) rectangle (3,1);\n\\end{tikzpicture}"
OTHER_DRAWING = "\\begin{tikzpicture}\\draw (0,0) circle (1);\\end{tikzpicture}"


def _draft(type: str, **parts: JsonObject) -> Draft:
    return Draft(
        draft_id="D1",
        type=type,
        kind="k",
        spec_revision=1,
        plan_version_id="LPV-1",
        session_id=None,
        unit=Unit.PLAN_STEP,
        units=tuple(LessonUnit(step, step.title(), Unit.PLAN_STEP) for step in parts),
        parts=dict(parts),
    )


def _asking(*questions: str) -> JsonObject:
    return {"questions_for_the_class": [{"question": q, "expected_answer": "x"} for q in questions]}


def test_a_question_asked_in_two_steps_is_told_to_the_step_that_is_not_the_evaluation() -> None:
    draft = _draft(
        "lesson-note",
        core1=_asking("What is 1/4 + 2/4?", "What is 3/8 + 2/8?"),
        evaluation=_asking("what is  1/4 + 2/4?"),
    )

    issues = repeated_questions(draft)

    assert len(issues) == 1
    assert issues[0].startswith("core1: 'What is 1/4 + 2/4?' is also asked in evaluation")


def test_a_worked_example_problem_asked_again_in_another_step_is_repeated() -> None:
    draft = _draft(
        "lesson-note",
        core1={"worked_examples": [{"problem": "60 cm x 8,000 steps"}]},
        core2=_asking("60 cm x 8,000 steps"),
    )

    assert [issue.split(":")[0] for issue in repeated_questions(draft)] == ["core2"]


def test_the_same_question_twice_in_one_step_or_distinct_questions_is_not_repeated() -> None:
    draft = _draft("lesson-note", core1=_asking("Q one", "Q one"), evaluation=_asking("Q two"))

    assert repeated_questions(draft) == []


def _slide(figure: str | None) -> JsonObject:
    slide: JsonObject = {"title": "T", "points": [{"point": "p"}], "speaker_notes": "x" * 30}
    if figure is not None:
        slide["figure"] = figure
    return slide


NOTE = {"core1": f"#### Figures\n\nA rectangle\n\n{DRAWING}\n\n#### Worked examples"}


def test_a_slide_drawing_copied_from_the_note_passes_however_its_lines_are_spaced() -> None:
    reflowed = DRAWING.replace("\n  ", " ")
    draft = _draft("slide-deck", core1={"slides": [_slide(reflowed)]})

    assert slide_figure_issues(draft, NOTE) == []


def test_a_slide_drawing_the_note_does_not_have_goes_back_to_the_writer() -> None:
    draft = _draft("slide-deck", core1={"slides": [_slide(None), _slide(OTHER_DRAWING)]})

    issues = slide_figure_issues(draft, NOTE)

    assert len(issues) == 1 and issues[0].startswith("core1: slide 2: this drawing is not one")


def test_without_an_approved_note_a_drawing_cannot_be_compared() -> None:
    draft = _draft("slide-deck", core1={"slides": [_slide(OTHER_DRAWING)]})

    assert slide_figure_issues(draft, {}) == []


class _Lessons:
    def __init__(self, note: dict[str, str]) -> None:
        self.note, self.reads = note, 0

    async def plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView | None:
        return None

    async def concluded(self, db: AsyncSession, plan_version_id: str) -> bool:
        return False

    async def approved_note_sections(
        self, db: AsyncSession, plan_version_id: str
    ) -> dict[str, str]:
        self.reads += 1
        return self.note


@pytest.mark.asyncio
async def test_the_deck_check_reads_the_note_only_when_a_slide_has_a_drawing(
    db: AsyncSession,
) -> None:
    lessons = _Lessons(NOTE)
    check = slide_deck_checks(lessons)

    assert await check(db, _draft("slide-deck", core1={"slides": [_slide(None)]})) == []
    assert lessons.reads == 0
    issues = await check(db, _draft("slide-deck", core1={"slides": [_slide(OTHER_DRAWING)]}))
    assert lessons.reads == 1 and len(issues) == 1
