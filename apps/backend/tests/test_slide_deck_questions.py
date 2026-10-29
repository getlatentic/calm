"""The evaluation's slides show only questions, and no other step rehearses its problems."""

from __future__ import annotations

from app.domains.artefacts.core.domain.parts import Unit
from app.domains.content_engine.application.slide_deck_checks import slide_deck_issues
from app.domains.content_engine.application.slide_deck_questions import evaluation_slide_issues
from app.domains.content_engine.domain.draft import Draft
from app.domains.content_engine.domain.lesson import LessonUnit
from app.shared.json_types import JsonObject, JsonValue

NOTES = "Ask the class, wait for answers, and note anyone who forgets to round."


def _slide(*points: str, title: str = "A slide") -> JsonObject:
    return {
        "title": title,
        "points": [{"point": point} for point in points],
        "speaker_notes": NOTES,
    }


def _part(slides: list[JsonObject]) -> JsonObject:
    shown: list[JsonValue] = [*slides]
    return {"slides": shown}


def _deck(**steps: list[JsonObject]) -> Draft:
    return Draft(
        draft_id="D1",
        type="slide-deck",
        kind="slide_deck",
        spec_revision=1,
        plan_version_id="LPV-1",
        session_id=None,
        unit=Unit.PLAN_STEP,
        units=tuple(LessonUnit(step, step.title(), Unit.PLAN_STEP) for step in steps),
        parts={step: _part(slides) for step, slides in steps.items()},
    )


def test_an_evaluation_slide_that_states_the_answer_is_sent_back() -> None:
    draft = _deck(
        evaluation=[
            _slide("Estimate the distance for $60\\text{ cm}$ steps, $8,315$ steps"),
            _slide("Approx $4.99\\text{ km}$ (near $5\\text{ km}$)", title="Number line"),
        ]
    )

    issues = evaluation_slide_issues(draft)

    assert len(issues) == 1
    assert issues[0].startswith("evaluation: slide 2: 'Approx $4.99")
    assert "speaker notes" in issues[0]


def test_a_question_that_asks_approximately_or_has_no_result_is_not_an_answer() -> None:
    draft = _deck(
        evaluation=[
            _slide("Approximately how far is the school for $60\\text{ cm}$ steps?"),
            _slide("Estimate the distance for $50\\text{ cm}$ steps, $10{,}000$ steps"),
        ]
    )

    assert evaluation_slide_issues(draft) == []


def test_a_slide_in_another_step_with_the_evaluations_problem_is_sent_back() -> None:
    draft = _deck(
        core1=[
            _slide("Convert $60\\text{ cm}$ to $0.6\\text{ m}$", "Multiply by $8{,}000$ steps"),
            _slide("Estimate distance for $60\\text{ cm}$ steps, $8{,}315$ steps"),
        ],
        evaluation=[_slide("Estimate the distance for $60\\text{ cm}$ steps, $8,315$ steps")],
    )

    issues = evaluation_slide_issues(draft)

    assert len(issues) == 1
    assert issues[0].startswith("core1: slide 2: 'Estimate distance for $60")
    assert "practise with other numbers" in issues[0]


def test_other_steps_with_their_own_numbers_pass_and_the_checks_join_the_deck_checks() -> None:
    draft = _deck(
        core1=[_slide("Multiply: $0.6\\text{ m}\\times 8{,}000 = 4{,}800\\text{ m}$")],
        evaluation=[_slide("Estimate the distance for $60\\text{ cm}$ steps, $8{,}315$ steps")],
    )
    assert evaluation_slide_issues(draft) == []
    assert slide_deck_issues(draft) == []

    answered = _deck(evaluation=[_slide("Answer: about $5\\text{ km}$")])
    assert len(slide_deck_issues(answered)) == 1
