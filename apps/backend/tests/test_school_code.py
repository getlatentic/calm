"""A school's code is made from its name, fits its column, and never repeats another's."""

from __future__ import annotations

from app.domains.school.domain.school_code import MAX_CODE_LENGTH, code_base, free_code


def test_the_code_is_the_name_in_capitals_with_dashes() -> None:
    assert code_base("  St. Mary's  Girls' School ") == "ST-MARY-S-GIRLS-SCHOOL"


def test_a_name_with_no_letters_or_digits_still_gets_a_code() -> None:
    assert code_base("—") == "SCHOOL"


def test_a_long_name_leaves_room_for_an_ending() -> None:
    base = code_base("Federal Government College of Science and Technology")
    assert len(free_code(base, {base} | {f"{base}-{n}" for n in range(2, 99)})) <= MAX_CODE_LENGTH


def test_the_first_free_ending_is_taken() -> None:
    assert free_code("KC", {"KC", "KC-2"}) == "KC-3"
    assert free_code("KC", {"KC-2"}) == "KC"
