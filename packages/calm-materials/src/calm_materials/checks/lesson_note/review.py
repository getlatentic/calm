"""Every fault of a lesson note: each step's own, then what the steps say to each other."""

from __future__ import annotations

from collections.abc import Mapping

from calm.rules.draft_sections import step_parts

from .across_steps import Steps, repeated_questions
from .faults import step_faults
from .rounding_taught import rounding_taught
from .worked_and_asked import questions_worked_already


def review(payload: Mapping[str, object]) -> list[str]:
    """The faults of the draft a payload holds; empty when the note passes."""
    steps: Steps = step_parts(payload)
    return [
        *(f"{step}: {fault}" for step, part in steps for fault in step_faults(part)),
        *repeated_questions(steps),
        *questions_worked_already(steps),
        *rounding_taught(steps),
    ]
