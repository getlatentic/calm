"""A class test keeps only items that grade a right answer as right, drawing afresh for more."""

from __future__ import annotations

import asyncio

import pytest

from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.specifications.seed import seed_specification
from app.domains.assessments.application.diagnostic_generator import DiagnosticMCQItem
from app.domains.assessments.application.diagnostic_service import (
    ClassTestLesson,
    DiagnosticGenerationError,
    DiagnosticGenerationService,
)
from app.domains.assessments.application.item_reader import ItemToRead
from app.domains.assessments.domain.item_checks import is_sound
from app.shared.session_plan_view import LessonPlanObjectiveView


def _item(stem: str, options: dict[str, str], correct: str = "B") -> DiagnosticMCQItem:
    return DiagnosticMCQItem(
        stem=stem,
        options=options,
        correct_option=correct,
        distractor_misconceptions={},
        difficulty="easy",
    )


_SOUND = {"A": "12,000,000,000", "B": "12,000,000,000,000", "C": "1,200", "D": "120"}
#: The run's Q6: the answer written out twice, under B and under C.
_REPEATED = {
    "A": "five trillion twenty-three million four thousand seven",
    "B": "five trillion twenty-three billion four million seven thousand",
    "C": "Five trillion  twenty-three billion four million seven thousand",
    "D": "five trillion two hundred three billion four million seven thousand",
}


def test_an_item_whose_options_repeat_or_lack_the_answer_is_not_gradable() -> None:
    assert is_sound(_SOUND, "B")
    assert not is_sound(_REPEATED, "B")
    assert not is_sound(_SOUND, "E")
    assert not is_sound({**_SOUND, "D": "  "}, "B")


class _Draws:
    """Hands out one scripted list of items per draw."""

    def __init__(self, *draws: list[DiagnosticMCQItem]) -> None:
        self.draws = list(draws)
        self.asked: list[int] = []

    async def generate(self, *, draw: int, **_: object) -> list[DiagnosticMCQItem]:
        self.asked.append(draw)
        return self.draws[draw] if draw < len(self.draws) else []


_LESSON = "A proper fraction has numerator < denominator; improper, numerator ≥ denominator."


class _Reader:
    """Answers each item as scripted by its stem; unscripted items read as keyed."""

    def __init__(self, reads: dict[str, set[str]] | None = None) -> None:
        self.reads = reads or {}
        self.read: list[ItemToRead] = []

    async def correct_options(self, item: ItemToRead) -> set[str]:
        self.read.append(item)
        return self.reads.get(item.stem, {"B"})


def _payloads(generator: _Draws, reader: _Reader | None = None) -> list[dict[str, object]]:
    service = DiagnosticGenerationService(generator=generator, reader=reader)  # type: ignore[arg-type]
    return asyncio.run(
        service._build_item_payloads(
            specification=seed_specification(ArtefactType.DIAGNOSTIC.value),
            objectives=[LessonPlanObjectiveView(lesson_objective_id="lop01", objective_text="x")],
            subtopic_id="sub",
            plan_version_id="LPV-1",
            lesson=ClassTestLesson(
                taught=_LESSON, subject="Mathematics", grade="JSS1", topic="Fractions"
            ),
            item_count=2,
        )
    )


def test_a_sound_first_draw_is_all_that_is_asked_for() -> None:
    generator = _Draws([_item("one", _SOUND), _item("two", _SOUND)])

    payloads = _payloads(generator)

    assert [p["stem"] for p in payloads] == ["one", "two"]
    assert generator.asked == [0]


def test_an_ungradable_item_is_replaced_from_a_fresh_draw() -> None:
    generator = _Draws(
        [_item("one", _SOUND), _item("repeats", _REPEATED)],
        [_item("one", _SOUND), _item("three", _SOUND)],
    )

    payloads = _payloads(generator)

    assert [p["stem"] for p in payloads] == ["one", "three"]
    assert generator.asked == [0, 1]


def test_an_objective_with_no_gradable_item_after_every_draw_fails_the_test() -> None:
    generator = _Draws(*[[_item("repeats", _REPEATED)]] * 3)

    with pytest.raises(DiagnosticGenerationError, match="objective_has_no_gradable_items"):
        _payloads(generator)
    assert generator.asked == [0, 1, 2]


_FRACTIONS = {"A": "5/6", "B": "8/5", "C": "4/4", "D": "2/3"}


def test_an_item_a_second_reader_finds_two_answers_to_is_replaced() -> None:
    """Staging's Q1: 8/5 keyed as the one improper fraction, while 4/4 is improper too."""
    generator = _Draws(
        [_item("Which is an improper fraction?", _FRACTIONS), _item("two", _SOUND)],
        [_item("three", _SOUND)],
    )
    reader = _Reader({"Which is an improper fraction?": {"B", "C"}})

    payloads = _payloads(generator, reader)

    assert [p["stem"] for p in payloads] == ["two", "three"]
    assert generator.asked == [0, 1]


def test_the_reader_is_given_the_lesson_and_never_the_key() -> None:
    reader = _Reader()

    _payloads(_Draws([_item("one", _SOUND), _item("two", _SOUND)]), reader)

    assert [item.stem for item in reader.read] == ["one", "two"]
    assert {item.lesson for item in reader.read} == {_LESSON}
    assert not any(hasattr(item, "correct_option") for item in reader.read)


def test_an_item_whose_key_the_reader_rejects_is_replaced() -> None:
    generator = _Draws([_item("one", _SOUND), _item("wrong key", _SOUND)], [_item("three", _SOUND)])

    payloads = _payloads(generator, _Reader({"wrong key": {"A"}}))

    assert [p["stem"] for p in payloads] == ["one", "three"]


def test_an_item_that_fails_the_shape_check_is_never_read() -> None:
    reader = _Reader()

    _payloads(
        _Draws([_item("repeats", _REPEATED), _item("one", _SOUND), _item("two", _SOUND)]), reader
    )

    assert [item.stem for item in reader.read] == ["one", "two"]
