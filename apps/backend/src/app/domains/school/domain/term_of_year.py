"""Which term of the school year a day falls in, from the terms' dates in any one year."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class TermDates:
    name: str
    starts_on: date
    ends_on: date


def _month_day(day: date) -> tuple[int, int]:
    return (day.month, day.day)


def _holds(term: TermDates, day: tuple[int, int]) -> bool:
    start, end = _month_day(term.starts_on), _month_day(term.ends_on)
    if start <= end:
        return start <= day <= end
    return day >= start or day <= end


def term_of_year(day: date, terms: list[TermDates]) -> str | None:
    """The term ``day`` falls in by month and day; between terms, the next to start.

    Terms are compared by month and day because a school's terms come at the same time each year,
    and the dates may be stored for one year only.
    """
    if not terms:
        return None
    today = _month_day(day)
    for term in terms:
        if _holds(term, today):
            return term.name
    starts = sorted(terms, key=lambda term: _month_day(term.starts_on))
    upcoming = [term for term in starts if _month_day(term.starts_on) > today]
    return (upcoming or starts)[0].name
