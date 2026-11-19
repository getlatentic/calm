"""A learner's password is stored as salted scrypt; their student ID comes from their surname."""

from __future__ import annotations

from app.domains.learners.domain.passwords import hash_password, password_matches
from app.domains.learners.domain.student_ids import new_student_id, starting_password, surname_of


def test_a_password_matches_only_itself_and_each_hash_is_salted() -> None:
    first, second = hash_password("sunflower7"), hash_password("sunflower7")

    assert first != second, "a fresh salt each time"
    assert first.startswith("scrypt$")
    assert password_matches("sunflower7", first) and password_matches("sunflower7", second)
    assert not password_matches("sunflower8", first)
    assert not password_matches("sunflower7", "not-a-hash")


def test_the_student_id_and_starting_password_come_from_the_surname() -> None:
    assert surname_of("  Kemi  Adeyemi-Bello ") == "Adeyemi-Bello"
    assert starting_password("Adeyemi-Bello") == "adeyemi-bello"
    assert new_student_id("Ọ̀ṣun-Adé")[:4] == "OSU-"
    assert new_student_id("Obi")[:4] == "OBI-" and new_student_id("Obi")[4:].isdigit()
    assert new_student_id("")[:4] == "STU-"
