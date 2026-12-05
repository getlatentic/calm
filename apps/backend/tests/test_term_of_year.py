"""Which term of the school year a day falls in, from one year's term dates."""

from __future__ import annotations

from datetime import date

from app.domains.school.domain.term_of_year import TermDates, term_of_year

TERMS = [
    TermDates("First Term", date(2024, 9, 16), date(2024, 12, 13)),
    TermDates("Second Term", date(2025, 1, 6), date(2025, 3, 28)),
    TermDates("Third Term", date(2025, 4, 28), date(2025, 7, 18)),
]


def test_a_day_in_a_term_is_that_term_in_any_year() -> None:
    assert term_of_year(date(2026, 11, 20), TERMS) == "First Term"
    assert term_of_year(date(2027, 2, 1), TERMS) == "Second Term"
    assert term_of_year(date(2027, 5, 1), TERMS) == "Third Term"


def test_between_terms_it_is_the_next_term_to_start() -> None:
    assert term_of_year(date(2026, 12, 20), TERMS) == "Second Term", "after Christmas, January's"
    assert term_of_year(date(2026, 4, 10), TERMS) == "Third Term"
    assert term_of_year(date(2026, 8, 10), TERMS) == "First Term"


def test_a_term_across_new_year_holds_both_sides() -> None:
    terms = [TermDates("Winter", date(2024, 11, 1), date(2025, 2, 28))]
    assert term_of_year(date(2026, 1, 15), terms) == "Winter"


def test_no_dates_no_term() -> None:
    assert term_of_year(date(2026, 11, 20), []) is None
