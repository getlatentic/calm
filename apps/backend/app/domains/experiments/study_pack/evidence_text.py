"""Sanitizes note and question text for what a condition is allowed to show the model.

Strips review commentary and replaces TikZ drawing source with a reference to the
attached figure plus whatever text the drawing itself carries — the source is
forbidden to reproduce, but its labels and measurements are often the only place a
worked example's dimensions appear.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Any

from app.domains.artefacts.types.lesson_plan.drafting.domain.note_figures import figures_in_text

# Commentary the transcription marks as commentary. Structural, so removing it cannot
# be wrong — unlike guessing at prose, which is how a construction method, seven sets
# of dimensions and a lesson's circle vocabulary were deleted. An HTML comment can wrap
# a span mid-caption, which a line-prefixed markdown blockquote cannot; both are
# authored by hand, never inferred.
REVIEW_MARKUP = re.compile(r"<!--.*?-->|<aside\b[^>]*>.*?</aside>", re.DOTALL)


def without_review_markup(note: str) -> str:
    """Her note with anything marked as review commentary removed."""
    return re.sub(r"[ \t]+\n", "\n", REVIEW_MARKUP.sub("", note))


# What a TikZ node renders as text on the drawing — its body, not its placement.
# Matches a standalone ``\node`` and one hung off a path, ``\draw ... node {face};``,
# which is how `t3-w04` labels the cube it defines "face", "vertex" and "edge" on.
# One level of nesting, because a measurement is written ``{$15\\,\\text{cm}$}``.
# ``node/.style={...}`` is a style declaration, not something written on the page.
_DRAWN_NODE = re.compile(r"node\b(?!\s*/)[^;{]*\{((?:[^{}]|\{[^{}]*\})*)\}")
# Markup a reader never sees: font/spacing commands and math delimiters.
_LATEX_NOISE = re.compile(
    r"\\(?:text|mathrm|textbf|small|large|quad|qquad|hspace)\b|\\[,;:!]|[$\\{}]"
)


def drawn_labels(tikz: str) -> list[str]:
    """The text her drawing carries, in the order it is drawn.

    Everything a reader sees written ON the figure: dimensions, and the words
    the lesson turns on. `t3-w02` labels seven of fourteen drawings with the
    dimensions its prose never repeats, and `t3-w04`'s cube is where "face",
    "vertex" and "edge" are shown — the three terms that lesson exists to
    define. Stripping the source deleted all of it.
    """
    seen: list[str] = []
    for body in _DRAWN_NODE.findall(tikz):
        label = " ".join(_LATEX_NOISE.sub(" ", body).split())
        # Coordinates and bare punctuation are placement, not writing.
        if not label or re.fullmatch(r"[\d.,\s\-+()]+", label) or len(label) > 40:
            continue
        if label not in seen:
            seen.append(label)
    return seen


_TIKZ_SOURCE = re.compile(
    r"(?:\\begin\{center\}\s*)?\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}"
    r"(?:\s*\\end\{center\})?",
    re.DOTALL,
)


def _drawings_as_references(note: str, step_id: str) -> str:
    """The note with each TikZ drawing replaced by a reference to its attached figure.

    The drawing source is data the model is FORBIDDEN to reproduce, and the
    figure object itself travels with the section deterministically — so the
    source in-prompt was ~20KB per drawing-heavy lesson buying nothing. What the
    drawing SAYS is kept: its label and any measurements written on it, which are
    often the only place a worked example's dimensions appear.
    """
    refs = iter(figure.get("figure_ref") for figure in figures_in_text(note, step_id))

    def reference(match: re.Match[str]) -> str:
        figure_ref = next(refs, None)
        name = f"as {figure_ref}" if figure_ref else "here, unlabelled"
        written = drawn_labels(match.group(0))
        marked = f", marked {', '.join(written)}" if written else ""
        return f"[drawing attached to this section {name}{marked}]"

    return _TIKZ_SOURCE.sub(reference, note)


def question_as_asked(question: str) -> str:
    """A question with its drawing replaced by what is written on the drawing.

    Her evaluation Q8 on `t3-w02` is "Calculate the perimeter of the figure below" plus
    286 characters of TikZ, and the question string travelled verbatim: drawing source the
    model is forbidden to reproduce, in a condition that receives no figures. It read the
    coordinates as a shape, flattened them into a list of sides, and answered 27cm for a
    figure whose perimeter is about 32cm.

    The measurements ARE the question — it cannot be answered without them — so they stay,
    while the source goes and the absence is stated rather than left for the model to
    discover. The evidence path has done this since the figure work; this is the same
    treatment on the path that carries her questions.
    """

    def replace(match: re.Match[str]) -> str:
        written = drawn_labels(match.group(0))
        marked = f", marked {', '.join(written)}" if written else ""
        return f"[the figure is not included here{marked}]"

    return re.sub(r"\s*\n+\s*", " ", _TIKZ_SOURCE.sub(replace, question)).strip()


def _block_text(block: Mapping[str, Any]) -> str:
    """All the prose a lesson-plan block carries, whatever its type.

    A worked example keeps its working in ``steps[].content``, NOT in ``content`` — so
    reading only the latter passes the problem statement and silently drops every
    solution. On `t3-w02` that reduced ten worked perimeter examples to ten one-line
    questions.
    """
    parts = [
        str(block.get(key) or "") for key in ("content", "problem", "question", "final_answer")
    ]
    steps = block.get("steps")
    if isinstance(steps, list):
        parts.extend(str(entry.get("content") or "") for entry in steps if isinstance(entry, dict))
    return "\n\n".join(part.strip() for part in parts if part and part.strip())
