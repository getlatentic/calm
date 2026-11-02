"""A step whose worked examples round a number draws it on a number line."""

from __future__ import annotations

import re
from collections.abc import Mapping

from app.domains.content_engine.application.note_across_steps import EVALUATION_STEP
from app.domains.content_engine.application.slide_deck_coverage import worked_section
from app.domains.content_engine.application.slide_deck_questions import slides_of
from app.domains.content_engine.domain.draft import Draft

_ROUNDS = re.compile(r"≈|\\approx|\b(?:round(?:ed|ing)?|nearest)\b", re.IGNORECASE)


def unpictured_rounding(draft: Draft, note: Mapping[str, str]) -> list[str]:
    """Each step whose note rounds in a worked example and whose slides draw nothing."""
    return [
        f"{unit.unit_id}: the note rounds a number, which is a value placed on a scale; draw "
        "it on a slide of a rounding example: a number line with the number marked between "
        "the two whole numbers it lies between (see references/drawings.md)"
        for unit, part in draft.written()
        if unit.unit_id != EVALUATION_STEP
        and _ROUNDS.search(worked_section(note.get(unit.unit_id, "")))
        and not any(str(slide.get("figure") or "").strip() for slide, _ in slides_of(part))
    ]
