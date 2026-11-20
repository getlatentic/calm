"""A school is a real school, or the personal workspace a teacher gets when they sign up."""

from __future__ import annotations

from typing import Literal

from app.domains.teaching.domain import OWN_SCHOOL_CODE_PREFIX

SchoolKind = Literal["school", "personal"]


def school_kind(code: str) -> SchoolKind:
    """A personal workspace's code is ``T-`` and part of its teacher's id; a school's is its own."""
    return "personal" if code.startswith(OWN_SCHOOL_CODE_PREFIX) else "school"
