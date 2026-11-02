"""A number line on a slide places each mark where its value belongs."""

from __future__ import annotations

from app.domains.content_engine.application.slide_deck_number_lines import (
    marks_of,
    number_line_issues,
)
from tests.slide_deck_support import deck, slide


def _line(marks: str) -> str:
    return (
        "\\begin{tikzpicture}\\draw[thick] (0,0) -- (10,0);"
        f"\\foreach \\x/\\label in {{{marks}}} {{\\draw (\\x,0.15) -- (\\x,-0.15);}}"
        "\\end{tikzpicture}"
    )


def _drawn(marks: str) -> dict[str, object]:
    return {**slide("A number line", title="Rounding"), "figure": _line(marks)}


def test_the_marks_of_a_foreach_list_are_read_as_value_to_position() -> None:
    assert marks_of(_line("0/6, 10/7")) == {6.0: 0.0, 7.0: 10.0}
    assert marks_of("\\draw (0,0) -- (1,0);") == {}


def test_marks_spaced_by_their_values_with_the_whole_numbers_around_a_decimal_pass() -> None:
    draft = deck(core=[_drawn("0/6, 9/6.9, 10/7")])

    assert number_line_issues(draft) == []


def test_a_mark_out_of_place_is_told_where_it_belongs() -> None:
    issues = number_line_issues(deck(core=[_drawn("0/6, 2/6.9, 10/7")]))

    assert issues == ["core: slide 1: the mark 6.9 is at x=2 and belongs at x=9.00"]


def test_a_decimal_without_the_whole_numbers_around_it_is_sent_back() -> None:
    issues = number_line_issues(deck(core=[_drawn("2/6.9, 7/7")]))

    assert len(issues) == 1
    assert "6.9 lies between 6 and 7: mark both" in issues[0]
    assert issues[0].endswith("{0/6, 9/6.9, 10/7}")


def test_whole_number_marks_and_slides_without_a_line_are_not_checked() -> None:
    draft = deck(core=[_drawn("0/7000, 5/7500, 10/8000"), slide("No picture")])

    assert number_line_issues(draft) == []


def test_labels_that_carry_their_unit_are_read_and_checked_too() -> None:
    marks = "6.9/6.9\\,km, 7/7\\,km"

    assert marks_of(_line(marks)) == {6.9: 6.9, 7.0: 7.0}
    assert "6.9 lies between 6 and 7" in number_line_issues(deck(core=[_drawn(marks)]))[0]
