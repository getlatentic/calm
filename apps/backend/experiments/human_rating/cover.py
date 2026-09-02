"""The first page of every set: which set, which part, whose, and what it contains."""

from __future__ import annotations

from typing import Any

from .instructions import STUDY_LINE

SET_HEADING = "Evaluation Set"


def cover(
    external_id: str,
    part_title: str,
    rater_number: int,
    plan: dict[str, Any],
    contents: list[str],
) -> list[str]:
    lines = [
        f"# {SET_HEADING} {external_id}",
        "",
        f"**{part_title}**",
        "",
        f"**Rater {rater_number}**",
        "",
        STUDY_LINE,
        "",
        f"**Lesson.** {plan.get('subject')}, {plan.get('grade')}, {plan.get('term')}, "
        f"week {plan.get('week')} — {plan.get('topic')}",
        "",
        "**In this set, in order.**",
        "",
    ]
    lines += [f"{i}. {item}" for i, item in enumerate(contents, start=1)]
    lines += ["", "**Date completed:** ____________________", ""]
    return lines
