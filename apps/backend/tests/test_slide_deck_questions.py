"""The evaluation's slides show only questions, and no other step rehearses its problems."""

from __future__ import annotations

from app.domains.artefacts.core.domain.parts import Unit
from app.domains.content_engine.application.slide_deck_checks import slide_deck_issues
from app.domains.content_engine.application.slide_deck_questions import evaluation_slide_issues
from app.domains.content_engine.application.slide_deck_repeats import repeated_slides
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
    assert issues[0].startswith("core1: slide 2 puts a problem the evaluation asks")
    assert "another question of the note" in issues[0]


def test_the_evaluations_problem_split_over_several_points_of_a_slide_is_still_its_problem() -> (
    None
):
    draft = _deck(
        core1=[_slide("Step length $60\\text{ cm}$.", "$8{,}315$ steps taken.", "Estimate.")],
        evaluation=[_slide("$60\\text{ cm}$ per step, $8,315$ steps.", "Estimate the distance.")],
    )

    assert [issue.split(":")[0] for issue in evaluation_slide_issues(draft)] == ["core1"]


def test_other_steps_with_their_own_numbers_pass_and_the_checks_join_the_deck_checks() -> None:
    draft = _deck(
        core1=[_slide("Multiply: $0.6\\text{ m}\\times 8{,}000 = 4{,}800\\text{ m}$")],
        evaluation=[_slide("Estimate the distance for $60\\text{ cm}$ steps, $8{,}315$ steps")],
    )
    assert evaluation_slide_issues(draft) == []
    assert slide_deck_issues(draft) == []

    answered = _deck(evaluation=[_slide("Answer: about $5\\text{ km}$")])
    assert len(slide_deck_issues(answered)) == 1


def test_a_slide_that_shows_only_what_another_slide_of_its_step_shows_is_a_repeat() -> None:
    draft = _deck(
        core1=[
            _slide("Convert $60\\text{ cm}$ to $0.6\\text{ m}$."),
            _slide("Multiply: $0.6\\text{ m}\\times 8{,}000 = 4{,}800\\text{ m}$"),
            _slide(
                "Convert $60\\text{ cm}$ to $0.6\\text{ m}$",
                "Multiply: $0.6\\text{ m}\\times 8{,}000 = 4{,}800\\text{ m}$",
                "Answer: $4.8\\text{ km}$",
            ),
        ],
        intro=[_slide("Name a distance you estimate"), _slide("Name a distance you estimate")],
    )

    assert repeated_slides(draft) == [
        "core1: slide 1 shows only what slide 3 shows; show each idea once, on one slide",
        "core1: slide 2 shows only what slide 3 shows; show each idea once, on one slide",
        "intro: slide 2 shows only what slide 1 shows; show each idea once, on one slide",
    ]


def test_a_latex_command_outside_dollar_signs_is_sent_back_on_a_slide_or_in_its_notes() -> None:
    draft = _deck(
        core1=[
            {
                "title": "What is estimation?",
                "points": [{"point": "Uses the symbol \\approx"}, {"point": "Uses $\\approx$"}],
                "speaker_notes": "Explain that the symbol \\approx means about, and write it.",
            }
        ]
    )

    issues = slide_deck_issues(draft)

    assert len(issues) == 2
    assert all("LaTeX command outside $ signs" in issue for issue in issues)
    assert issues[0].startswith("core1: slide 1: 'Uses the symbol \\\\approx'")


def test_words_inside_dollar_signs_and_given_find_on_a_question_without_numbers_are_sent_back() -> (
    None
):
    draft = _deck(
        intro=[
            _slide("$Estimation = \\text{a quick approximate calculation}$", title="Recall"),
            _slide("Given: you walk to the market each day", "Find: how far you walk"),
            _slide("Given: step $60\\text{ cm}$", "Find: the step in $\\text{m}$"),
        ]
    )

    issues = slide_deck_issues(draft)

    assert [issue.split(":")[1].strip() for issue in issues] == ["slide 1", "slide 2"]
    assert "words inside $ signs" in issues[0]
    assert "'Given' and 'Find' labels are for a problem with numbers" in issues[1]


def test_a_point_that_carries_on_the_sentence_of_the_point_before_it_is_sent_back() -> None:
    draft = _deck(
        intro=[
            _slide("By the end I can estimate distances", "and use the number of steps"),
            _slide("Add the tops", "Keep the bottom"),
        ]
    )

    issues = slide_deck_issues(draft)

    assert len(issues) == 1
    assert issues[0].startswith("intro: slide 1: 'and use the number of steps' carries on")
