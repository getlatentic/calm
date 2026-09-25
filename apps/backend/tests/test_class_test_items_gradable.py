"""A class test keeps only items that grade a right answer as right, drawing afresh for more."""

from __future__ import annotations

import asyncio

import pytest

from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.specifications.seed import seed_specification
from app.domains.assessments.application.diagnostic_generator import DiagnosticMCQItem
from app.domains.assessments.application.diagnostic_service import (
    DiagnosticGenerationError,
    DiagnosticGenerationService,
)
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


def _payloads(generator: _Draws) -> list[dict[str, object]]:
    service = DiagnosticGenerationService(generator=generator)  # type: ignore[arg-type]
    return asyncio.run(
        service._build_item_payloads(
            specification=seed_specification(ArtefactType.DIAGNOSTIC),
            objectives=[LessonPlanObjectiveView(lesson_objective_id="lop01", objective_text="x")],
            subtopic_id="sub",
            plan_version_id="LPV-1",
            subject="Mathematics",
            grade="JSS1",
            topic="Trillions",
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
