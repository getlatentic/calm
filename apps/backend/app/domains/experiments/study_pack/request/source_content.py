"""Normalise teacher-authored lesson content before request projection."""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Any

from app.domains.artefacts.types.lesson_plan.drafting.domain.instructional_events import (
    instructional_events as _instructional_events,
)
from app.domains.artefacts.types.lesson_plan.drafting.domain.note_figures import figures_in_text

instructional_events = _instructional_events

REVIEW_MARKUP = re.compile(r"<!--.*?-->|<aside\b[^>]*>.*?</aside>", re.DOTALL)
_DRAWN_NODE = re.compile(r"node\b(?!\s/)[^;{]*\{((?:[^{}]|\{[^{}]*\})*)\}")
_LATEX_NOISE = re.compile(
    r"\\(?:text|mathrm|textbf|small|large|quad|qquad|hspace)\b|\\[,;:!]|[$\\{}]"
)
_TIKZ_SOURCE = re.compile(
    r"(?:\\begin\{center\}\s*)?\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}"
    r"(?:\s*\\end\{center\})?",
    re.DOTALL,
)


def without_review_markup(note: str) -> str:
    """Remove transcription commentary without altering authored prose."""
    return re.sub(r"[ \t]+\n", "\n", REVIEW_MARKUP.sub("", note))


def drawn_labels(tikz: str) -> list[str]:
    """Return the reader-visible labels carried by a TikZ drawing."""
    seen: list[str] = []
    for body in _DRAWN_NODE.findall(tikz):
        label = " ".join(_LATEX_NOISE.sub(" ", body).split())
        if not label or re.fullmatch(r"[\d.,\s\-+()]+", label) or len(label) > 40:
            continue
        if label not in seen:
            seen.append(label)
    return seen


def drawings_as_references(note: str, step_id: str) -> str:
    """Replace TikZ source with labelled references while preserving its labels."""
    refs = iter(figure.get("figure_ref") for figure in figures_in_text(note, step_id))

    def reference(match: re.Match[str]) -> str:
        figure_ref = next(refs, None)
        name = f"as {figure_ref}" if figure_ref else "here, unlabelled"
        written = drawn_labels(match.group(0))
        marked = f", marked {', '.join(written)}" if written else ""
        return f"[drawing attached to this section {name}{marked}]"

    return _TIKZ_SOURCE.sub(reference, note)


def question_as_asked(question: str) -> str:
    """Remove drawing source from a question while retaining drawn measurements."""

    def replace(match: re.Match[str]) -> str:
        written = drawn_labels(match.group(0))
        marked = f", marked {', '.join(written)}" if written else ""
        return f"[the figure is not included here{marked}]"

    return re.sub(r"\s*\n+\s*", " ", _TIKZ_SOURCE.sub(replace, question)).strip()


def block_text(block: Mapping[str, Any]) -> str:
    """Collect all prose-bearing fields from a lesson-plan block."""
    parts = [
        str(block.get(key) or "") for key in ("content", "problem", "question", "final_answer")
    ]
    steps = block.get("steps")
    if isinstance(steps, list):
        parts.extend(str(entry.get("content") or "") for entry in steps if isinstance(entry, dict))
    return "\n\n".join(part.strip() for part in parts if part and part.strip())
