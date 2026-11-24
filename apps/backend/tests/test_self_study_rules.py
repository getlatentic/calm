"""Self-study's rules: which questions a quick check asks, and how its answers are read."""

from __future__ import annotations

import pytest

from app.domains.self_study.application.answers import mark_quick_check
from app.domains.self_study.application.types import ClassTestItem
from app.domains.self_study.domain.rules import CheckItem, draw_quick_check, overall_band


def _item(item_id: str, objective: str, order: int) -> CheckItem:
    return CheckItem(item_id=item_id, objective_id=objective, objective_order=order)


def test_two_questions_per_objective_in_lesson_order() -> None:
    drawn = draw_quick_check(
        [
            _item("b1", "lop02", 2),
            _item("a1", "lop01", 1),
            _item("b2", "lop02", 2),
            _item("a2", "lop01", 1),
            _item("a3", "lop01", 1),
        ]
    )
    assert drawn == ["a1", "a2", "b1", "b2"]


def test_an_objective_with_one_question_is_not_asked_about() -> None:
    """The personaliser would keep its class section anyway, so the question would be wasted."""
    assert draw_quick_check(
        [_item("a1", "lop01", 1), _item("b1", "lop02", 2), _item("b2", "lop02", 2)]
    ) == [
        "b1",
        "b2",
    ]


@pytest.mark.parametrize(
    ("correct", "total", "band"),
    [
        (0, 4, "remediate"),
        (1, 4, "remediate"),
        (2, 4, "reinforce"),
        (3, 4, "extend"),
        (4, 4, "extend"),
        (0, 0, "remediate"),
    ],
)
def test_the_overall_band_uses_the_class_test_thresholds(
    correct: int, total: int, band: str
) -> None:
    assert overall_band(correct, total) == band


def _class_item(item_id: str, objective: str, correct: str = "A") -> ClassTestItem:
    return ClassTestItem(
        item_id=item_id,
        objective_id=objective,
        objective_order=1,
        stem=f"Question {item_id}",
        options={"A": "one", "B": "two"},
        correct_option=correct,
        option_misconceptions={"B": "adds_numerators"},
    )


def test_marking_reads_the_check_as_a_class_test_per_objective() -> None:
    items = [
        _class_item("a1", "lop01"),
        _class_item("a2", "lop01"),
        _class_item("b1", "lop02"),
        _class_item("b2", "lop02"),
    ]
    marked = mark_quick_check(items, {"a1": "A", "a2": "A", "b1": "B", "b2": "A"})
    assert (marked.correct, marked.total) == (3, 4)
    assert marked.bands == {"lop01": "extend", "lop02": "reinforce"}
    objectives = {row["lesson_objective_id"]: row for row in marked.results["objectives"]}
    assert objectives["lop02"]["misconception_code"] == "adds_numerators"


def test_unsure_is_marked_not_right_with_no_misconception() -> None:
    items = [_class_item("a1", "lop01"), _class_item("a2", "lop01")]
    marked = mark_quick_check(items, {"a1": "unsure", "a2": "A"})
    assert (marked.correct, marked.total) == (1, 2)
    assert marked.results["objectives"][0]["misconception_code"] is None
