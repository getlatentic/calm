"""What a step's slides need to be shown to a class; a slide that falls short goes back."""

from __future__ import annotations

import re
from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.content_destination import Check
from app.domains.content_engine.application.drafting_ports import Lessons
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject, JsonValue

MAX_SLIDES = 12
MAX_POINTS = 5
MAX_POINT_WORDS = 12
MAX_TITLE_WORDS = 10
MIN_NOTES_CHARS = 20

_MATHS = re.compile(r"\$[^$]*\$")
_ONLY_WORDS_IN_MATHS = re.compile(r"^\$\\text\{[^{}$]*\}\$$")
_DRAWING = re.compile(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", re.DOTALL)


def _words(text: str) -> int:
    """A formula counts as one word, because the class reads it as one."""
    return len(_MATHS.sub("x", text).split())


def _records(value: JsonValue | None) -> list[JsonObject]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _text(value: JsonValue | None) -> str:
    return str(value).strip() if value is not None else ""


def _slide_faults(number: int, slide: JsonObject) -> list[str]:
    where = f"slide {number}"
    faults: list[str] = []
    title = _text(slide.get("title"))
    if _words(title) > MAX_TITLE_WORDS:
        faults.append(f"{where}: the title runs past {MAX_TITLE_WORDS} words; say it in a few")
    points = [_text(p.get("point")) for p in _records(slide.get("points"))]
    if len(points) > MAX_POINTS:
        faults.append(f"{where} has {len(points)} points; keep at most {MAX_POINTS}")
    for point in points:
        if _ONLY_WORDS_IN_MATHS.match(point):
            faults.append(
                f"{where}: {point!r} is only words inside $ signs; write it as plain text"
            )
        if _words(point) > MAX_POINT_WORDS:
            long = f"a point of {_words(point)} words runs past {MAX_POINT_WORDS}"
            faults.append(f"{where}: {long}: {point[:60]!r}")
    if not any(points) and not _text(slide.get("figure")):
        faults.append(f"{where} shows nothing: give it points or a drawing")
    if len(_text(slide.get("speaker_notes"))) < MIN_NOTES_CHARS:
        faults.append(f"{where} needs speaker notes: what the teacher says and asks while it is up")
    return faults


def slide_deck_issues(draft: Draft) -> list[str]:
    """Every fault in the slides written so far, each naming its step and slide."""
    issues: list[str] = []
    for unit, part in draft.written():
        slides = _records(part.get("slides"))
        if not slides:
            issues.append(f"{unit.unit_id}: write at least one slide")
        elif len(slides) > MAX_SLIDES:
            issues.append(
                f"{unit.unit_id}: {len(slides)} slides; keep a step to {MAX_SLIDES} at most"
            )
        for number, slide in enumerate(slides, start=1):
            issues += [f"{unit.unit_id}: {fault}" for fault in _slide_faults(number, slide)]
    return issues


def _compact(source: str) -> str:
    return re.sub(r"\s+", "", source)


def _figures(draft: Draft) -> list[tuple[str, int, str]]:
    return [
        (unit.unit_id, number, figure)
        for unit, part in draft.written()
        for number, slide in enumerate(_records(part.get("slides")), start=1)
        if (figure := _text(slide.get("figure")))
    ]


def slide_figure_issues(draft: Draft, note: Mapping[str, str]) -> list[str]:
    """A slide's drawing that is not one the approved lesson note has, copied unchanged."""
    if not note:
        return []
    drawn = {_compact(found) for body in note.values() for found in _DRAWING.findall(body)}
    return [
        f"{step}: slide {number}: this drawing is not one the lesson note has; copy a drawing "
        "from the note unchanged, or leave figure out"
        for step, number, figure in _figures(draft)
        if _compact(figure) not in drawn
    ]


def slide_deck_checks(lessons: Lessons) -> Check:
    """The deck's own checks, and its drawings against the lesson note the deck is made from."""

    async def check(db: AsyncSession, draft: Draft) -> list[str]:
        issues = slide_deck_issues(draft)
        if draft.plan_version_id is None or not _figures(draft):
            return issues
        note = await lessons.approved_note_sections(db, draft.plan_version_id)
        return [*issues, *slide_figure_issues(draft, note)]

    return check
