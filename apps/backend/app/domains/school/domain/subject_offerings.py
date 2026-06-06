"""Subject-offering catalog + student-profile validation.

Single source of truth lives in the **curriculum** domain — these are curriculum
subject-policy rules (slot counts, fields of study, trade subjects). The school
domain and its consumers reference them via ``school.domain``, so this module
re-exports the curriculum implementation rather than copying it.
"""

from __future__ import annotations

from app.domains.curriculum.domain.subject_offerings import (
    SubjectCatalog,
    SubjectSlotRules,
    load_subject_catalog,
    validate_student_subject_profile,
)

__all__ = [
    "SubjectCatalog",
    "SubjectSlotRules",
    "load_subject_catalog",
    "validate_student_subject_profile",
]
