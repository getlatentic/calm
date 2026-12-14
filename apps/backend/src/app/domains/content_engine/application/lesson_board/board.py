"""The lesson board: the plan's steps as columns, each material made from the plan as a row.

Each row shows the newest draft of its material on the current plan version, else the newest on
an earlier version, whose steps that have changed since are named so the teacher sees them.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from calm.engine.drafting.plan_outline import PlanOutline
from calm.plugins.content_types import ContentTypeDefinition

from app.domains.artefacts.types.lesson_plan.domain.current_version import current_version
from app.domains.content_engine.application.lesson_board.plan import (
    BoardPlan,
    PlanVersionRecord,
    board_plan,
    changed_steps,
)
from app.domains.content_engine.application.lesson_board.rows import (
    SUBMITTED,
    BoardRow,
    DraftRecord,
    SavedMaterial,
    board_row,
)

#: The kinds whose rows come first, in this order; the rest follow by label.
_FIRST_KINDS = ("lesson_note", "slide_deck")


@dataclass(frozen=True)
class LessonBoard:
    plan: BoardPlan | None
    #: The current plan's steps that differ from the version a row was made from.
    changed_steps: list[str]
    rows: list[BoardRow]
    #: What the plan says so far while it is being written, before it has a version.
    drafting: PlanOutline | None = None


@dataclass(frozen=True)
class _Lesson:
    """The plan versions a row can be made from, around the current one."""

    current: PlanVersionRecord
    earlier: frozenset[str]
    by_id: Mapping[str, PlanVersionRecord]


def _counts(draft: DraftRecord, saved: Mapping[str, SavedMaterial]) -> bool:
    """An open draft, or a submitted one whose material the teacher has not rejected."""
    if draft.is_open:
        return True
    material = saved.get(draft.saved_as) if draft.saved_as else None
    return draft.status == SUBMITTED and material is not None and not material.rejected


def _shown(drafts: list[DraftRecord], lesson: _Lesson) -> DraftRecord | None:
    current = [d for d in drafts if d.plan_version_id == lesson.current.version_id]
    pool = current or [d for d in drafts if d.plan_version_id in lesson.earlier]
    return max(pool, key=lambda d: d.created_at, default=None)


def _content_id(shown: DraftRecord, drafts: list[DraftRecord]) -> str | None:
    """What the shown draft revises or was saved as, else the material saved before it."""
    if shown.saved_as is not None:
        return shown.saved_as
    saved = [
        d for d in drafts if d.status == SUBMITTED and d.plan_version_id == shown.plan_version_id
    ]
    newest = max(saved, key=lambda d: d.created_at, default=None)
    return newest.saved_as if newest is not None else None


def _row_order(material: ContentTypeDefinition) -> tuple[int, str]:
    first = (
        _FIRST_KINDS.index(material.kind) if material.kind in _FIRST_KINDS else len(_FIRST_KINDS)
    )
    return first, material.label.casefold()


def _lesson(versions: Sequence[PlanVersionRecord]) -> _Lesson | None:
    standing = current_version([v.standing for v in versions])
    if standing is None:
        return None
    by_id = {v.version_id: v for v in versions}
    current = by_id[standing.version_id]
    earlier = frozenset(
        v.version_id for v in versions if v.standing.created_at < standing.created_at
    )
    return _Lesson(current, earlier, by_id)


def project_board(
    versions: Sequence[PlanVersionRecord],
    drafts: Sequence[DraftRecord],
    saved: Mapping[str, SavedMaterial],
    types: Sequence[ContentTypeDefinition],
    *,
    working_chats: frozenset[str],
) -> LessonBoard:
    """The board of a lesson whose plan has these versions; empty while it has no plan.

    An open draft is being written only while a turn of the chat that opened it runs.
    """
    lesson = _lesson(versions)
    if lesson is None:
        return LessonBoard(None, [], [])
    counted = [d for d in drafts if _counts(d, saved)]
    rows: list[BoardRow] = []
    changed: set[str] = set()
    for material in sorted((t for t in types if t.made_from_a_plan_version), key=_row_order):
        of_type = [d for d in counted if d.type == material.slug]
        shown = _shown(of_type, lesson)
        if shown is None:
            continue
        made_from = lesson.by_id[shown.plan_version_id]
        if made_from is not lesson.current:
            changed.update(changed_steps(made_from, lesson.current))
        content_id = _content_id(shown, of_type)
        found = saved.get(content_id) if content_id else None
        rows.append(
            board_row(material, shown, content_id, found, made_from.step_ids(), working_chats)
        )
    order = [step.step_id for step in lesson.current.body.steps]
    return LessonBoard(board_plan(lesson.current), [s for s in order if s in changed], rows)
