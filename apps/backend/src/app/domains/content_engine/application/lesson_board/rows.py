"""One material on the board: the draft it shows, and its part for each step of the plan."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

from calm.json_types import JsonObject
from calm.plugins.content_types import ContentTypeDefinition

from app.domains.content_engine.application.lesson_board.cells import MOST_LINES, cell_text

#: The cell of every part not written for one plan step: the material's lesson-wide part.
LESSON_CELL = "lesson"
OPEN = "open"
SUBMITTED = "submitted"


class CellState(StrEnum):
    DONE = "done"
    WRITING = "writing"
    WAITING = "waiting"


@dataclass(frozen=True)
class DraftRecord:
    """A class-level draft of a material made from a plan version, as stored."""

    draft_id: str
    type: str
    kind: str
    status: str
    plan_version_id: str
    #: Its units in order, each ``{"unit", "unit_id", "label"}``.
    units: list[JsonObject]
    #: The part written for each unit so far, by unit id.
    parts: JsonObject
    #: The content it revises, or what it was saved as once submitted.
    saved_as: str | None
    created_at: datetime
    #: The chat whose message opened it.
    made_in: str | None

    @property
    def is_open(self) -> bool:
        return self.status == OPEN

    def unit_ids(self) -> list[str]:
        return [str(unit.get("unit_id")) for unit in self.units]


@dataclass(frozen=True)
class SavedMaterial:
    content_id: str
    newest_version: int
    rejected: bool


@dataclass(frozen=True)
class BoardCell:
    state: CellState
    title: str | None
    lines: list[str]
    count: int | None


@dataclass(frozen=True)
class BoardRow:
    type: str
    label: str
    content_id: str | None
    version: int | None
    writing: bool
    made_from: str
    count: str | None
    cells: dict[str, BoardCell]


def _unit_cells(draft: DraftRecord, writing: bool) -> list[tuple[str, BoardCell]]:
    """Each unit's cell in unit order: written, the one being written, or waiting its turn.

    A draft no turn is writing shows only what it has: its chat stopped before the rest.
    """
    cells: list[tuple[str, BoardCell]] = []
    writing_found = False
    for unit_id in draft.unit_ids():
        part = draft.parts.get(unit_id)
        if isinstance(part, dict):
            text = cell_text(draft.kind, part)
            cells.append((unit_id, BoardCell(CellState.DONE, text.title, text.lines, text.count)))
        elif writing:
            state = CellState.WAITING if writing_found else CellState.WRITING
            writing_found = True
            cells.append((unit_id, BoardCell(state, None, [], None)))
    return cells


def _merged(cells: list[BoardCell]) -> BoardCell:
    """Several lesson-wide parts as one cell: busy while any is, its lines in unit order."""
    states = {cell.state for cell in cells}
    state = next(s for s in (CellState.WRITING, CellState.WAITING, CellState.DONE) if s in states)
    counts = [cell.count for cell in cells if cell.count is not None]
    return BoardCell(
        state=state,
        title=next((cell.title for cell in cells if cell.title), None),
        lines=[line for cell in cells for line in cell.lines][:MOST_LINES],
        count=sum(counts) if counts else None,
    )


def board_cells(draft: DraftRecord, plan_steps: set[str], writing: bool) -> dict[str, BoardCell]:
    """The cells by plan step; a unit that is no step of the plan goes in the lesson's cell."""
    by_step: dict[str, BoardCell] = {}
    lesson_wide: list[BoardCell] = []
    for unit_id, cell in _unit_cells(draft, writing):
        if unit_id in plan_steps:
            by_step[unit_id] = cell
        else:
            lesson_wide.append(cell)
    if lesson_wide:
        by_step[LESSON_CELL] = _merged(lesson_wide)
    return by_step


def _count(draft: DraftRecord, cells: dict[str, BoardCell]) -> str | None:
    """A short total: the kind's own items, such as slides, else the parts written."""
    done = [cell for cell in cells.values() if cell.state is CellState.DONE]
    if not done:
        return None
    if draft.kind == "slide_deck":
        slides = sum(cell.count or 0 for cell in done)
        return f"{slides} slide" if slides == 1 else f"{slides} slides"
    return "1 step" if len(done) == 1 else f"{len(done)} steps"


def board_row(
    material: ContentTypeDefinition,
    shown: DraftRecord,
    content_id: str | None,
    saved: SavedMaterial | None,
    plan_steps: set[str],
    working_chats: frozenset[str],
) -> BoardRow:
    writing = shown.is_open and shown.made_in in working_chats
    cells = board_cells(shown, plan_steps, writing)
    return BoardRow(
        type=material.slug,
        label=material.label,
        content_id=content_id,
        version=saved.newest_version if saved is not None else None,
        writing=writing,
        made_from=shown.plan_version_id,
        count=_count(shown, cells),
        cells=cells,
    )
