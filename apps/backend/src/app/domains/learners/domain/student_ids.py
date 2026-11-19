"""The student ID a learner signs in with, and the password they start with."""

from __future__ import annotations

import re
import secrets
import unicodedata


def surname_of(full_name: str) -> str:
    """The last word of a learner's name, as the starting password takes it."""
    words = full_name.split()
    return words[-1] if words else ""


def starting_password(surname: str) -> str:
    """The surname in lower case; the learner changes it at their first sign-in."""
    return surname.strip().lower()


def new_student_id(surname: str) -> str:
    """Up to three letters of the surname and four digits, as ``OBI-4821``.

    Random digits, so a classmate cannot work out another learner's ID from the class list;
    the caller retries on the rare clash with an ID in use.
    """
    # Accents come apart from their letters (Ọ̀ṣun reads OSUN), then anything else goes.
    plain = unicodedata.normalize("NFKD", surname).upper()
    letters = re.sub(r"[^A-Z]", "", plain)[:3] or "STU"
    return f"{letters}-{secrets.randbelow(10_000):04d}"
