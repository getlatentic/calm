"""The checks of the shipped materials, each one tool a plugin lists under ``checks``."""

from __future__ import annotations

from collections.abc import Mapping

from calm.rules import Rule

from calm_materials.checks.class_test.review import review as class_test_faults
from calm_materials.checks.lesson_note.review import review as lesson_note_faults
from calm_materials.checks.revision_note.review import review as revision_note_faults
from calm_materials.checks.slide_deck.review import review as slide_deck_faults

#: Each check by the name of the tool a plugin lists to have its drafts checked with it.
CHECKS: Mapping[str, Rule] = {
    "check_slide_deck": slide_deck_faults,
    "check_lesson_note": lesson_note_faults,
    "check_revision_note": revision_note_faults,
    "check_class_test": class_test_faults,
}
