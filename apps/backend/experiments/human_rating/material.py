"""A revision material as a rater reads it — whole, or one section at a time.

Answers sit after the questions they belong to, never under them: a rater who reads
the answer beside the question cannot judge whether the practice tests anything.
"""

from __future__ import annotations

from typing import Any

from experiments.h1_condition_eval.rater_packets import _numbered_here

from . import figures

Section = dict[str, Any]


def whole(sections: list[Section], *, level: int = 3) -> list[str]:
    """Every section in order, practice in place, all answers collected at the end."""
    lines: list[str] = []
    answers: list[str] = []
    for section in sections:
        lines += body(section, level=level)
        if section.get("practice"):
            answers += [f"**{section.get('title')}**", ""] + _answers(section) + [""]
    if answers:
        lines += [f"{'#' * level} Answers to the practice", ""] + answers
    return lines


def one(section: Section, *, level: int = 4) -> list[str]:
    """One section with its own practice and, after it, its own answers."""
    lines = body(section, level=level)
    if section.get("practice"):
        lines += [f"{'#' * (level + 1)} Answers", ""] + _answers(section) + [""]
    return lines


def body(section: Section, *, level: int) -> list[str]:
    lines = [f"{'#' * level} {section.get('title')}", ""]
    for block in section.get("blocks") or []:
        if text := (block.get("text") or "").strip():
            lines += [text, ""]
        elif caption := (block.get("caption") or "").strip():
            drawing = figures.png_for(block)
            label = block.get("figure_ref") or "Figure"
            if drawing:
                # No alt text: pandoc turns it into a second caption under the drawing.
                lines += [f"![]({drawing})", "", f"*{label}. {caption}*", ""]
            else:
                lines += [f"*[{label}: {caption}]*", ""]
    if practice := section.get("practice") or []:
        lines += ["**Practice**", ""]
        lines += [
            f"{i}. {_numbered_here(item.get('prompt'))}" for i, item in enumerate(practice, 1)
        ]
        lines.append("")
    return lines


def _answers(section: Section) -> list[str]:
    lines = []
    for i, item in enumerate(section.get("practice") or [], start=1):
        lines.append(f"{i}. {_numbered_here(item.get('answer'), like=item.get('prompt'))}")
        if solution := (item.get("worked_solution") or "").strip():
            lines.append(f"   {solution}")
    return lines


def by_objective(sections: list[Section]) -> dict[str, list[Section]]:
    out: dict[str, list[Section]] = {}
    for section in sections:
        out.setdefault(str(section.get("lesson_objective_id") or ""), []).append(section)
    return out
