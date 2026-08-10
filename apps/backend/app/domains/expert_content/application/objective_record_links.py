"""Which textbook records the expert linkage approved for a curriculum objective.

A lesson-plan objective carries a curriculum objective id; the expert-content
linkage maps that id to atomic objectives and those to textbook records. Walking
the bridge is what lets a condition declaring objective-scoped retrieval hand a
unit the passages approved for ITS objective, instead of the lesson's whole
reference list.

This returns a ranking, not passages: the caller already holds the plan's
approved references and only needs to know which of them belong to an objective
and in what order. Resolving the passage text stays with ``excerpt_resolver``.
"""

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.expert_content.models.ao_textbook_linkage import (
    AoTextbookObjectiveLink,
    AoTextbookRecordLink,
)

# Grounding value of a link role, best first: a section is grounded in
# exposition and worked examples before it is grounded in practice items.
_ROLE_RANK = {"foundation": 0, "instruction": 1, "worked_example": 2, "exercise": 3}
_UNRANKED_ROLE = len(_ROLE_RANK)


def _rank(role: str | None, link_order: int | None) -> tuple[int, int]:
    return (_ROLE_RANK.get(role or "", _UNRANKED_ROLE), link_order or 0)


async def resolve_objective_record_links(
    db: AsyncSession, curriculum_objective_ids: Sequence[str]
) -> dict[str, dict[str, tuple[int, int]]]:
    """curriculum_objective_id -> {record_id: grounding rank}, best rank first.

    An objective absent from the result has no approved linkage; the caller
    decides what an unlinked objective receives.
    """
    wanted = [
        objective_id for objective_id in dict.fromkeys(curriculum_objective_ids) if objective_id
    ]
    if not wanted:
        return {}
    rows = (
        await db.execute(
            select(
                AoTextbookObjectiveLink.curriculum_objective_id,
                AoTextbookRecordLink.record_id,
                AoTextbookRecordLink.role,
                AoTextbookRecordLink.link_order,
            )
            .join(
                AoTextbookRecordLink,
                (AoTextbookRecordLink.ao_id == AoTextbookObjectiveLink.ao_id)
                & (AoTextbookRecordLink.subtopic_id == AoTextbookObjectiveLink.subtopic_id),
            )
            .where(AoTextbookObjectiveLink.curriculum_objective_id.in_(wanted))
        )
    ).all()
    links: dict[str, dict[str, tuple[int, int]]] = {}
    for objective_id, record_id, role, link_order in rows:
        if not record_id:
            continue
        ranks = links.setdefault(objective_id, {})
        rank = _rank(role, link_order)
        # One record can reach an objective through several atomic objectives;
        # keep its strongest grounding role.
        if record_id not in ranks or rank < ranks[record_id]:
            ranks[record_id] = rank
    return links
