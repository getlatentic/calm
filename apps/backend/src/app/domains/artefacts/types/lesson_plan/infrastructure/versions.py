"""A lesson plan's versions, numbered in the order they were made, as every material's are.

A plan keeps its versions as ``plan_versions`` rows: each names the version it was made from, and
the approved one is what learners are taught from. The chat that made a version is the revision
turn that produced it, or what the engine recorded when it saved it.
"""

from __future__ import annotations

from calm.versions import MaterialVersion, VersionHistory
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import RevisionThread, RevisionTurn
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion


async def plan_versions(db: AsyncSession, plan_id: str) -> list[PlanVersion]:
    """The plan's versions, oldest first: version ``n`` is the ``n``-th."""
    rows = await db.scalars(
        select(PlanVersion)
        .where(PlanVersion.plan_id == plan_id)
        .order_by(PlanVersion.created_at, PlanVersion.id)
    )
    return list(rows)


async def _turns(db: AsyncSession, version_ids: list[str]) -> dict[str, tuple[str, str | None]]:
    """For each version a chat's turn made, that chat and what the turn said it changed."""
    rows = await db.execute(
        select(
            RevisionTurn.result_version_id, RevisionThread.revision_thread_id, RevisionTurn.summary
        )
        .join(RevisionThread, RevisionThread.id == RevisionTurn.thread_db_id)
        .where(RevisionTurn.result_version_id.in_(version_ids))
    )
    return {version_id: (chat, summary) for version_id, chat, summary in rows.all() if version_id}


def _made_in(version: PlanVersion) -> str | None:
    made_in = (version.run_metadata or {}).get("made_in")
    return made_in if isinstance(made_in, str) else None


async def plan_history(db: AsyncSession, plan_id: str) -> VersionHistory | None:
    """Every version of the plan and the approved one; none when there is no such plan."""
    versions = await plan_versions(db, plan_id)
    if not versions:
        return None
    number = {version.version_id: index for index, version in enumerate(versions, start=1)}
    turns = await _turns(db, list(number))
    approved = [number[v.version_id] for v in versions if v.status == PlanVersionStatus.APPROVED]
    return VersionHistory(
        tuple(
            MaterialVersion(
                number=number[version.version_id],
                based_on=number.get(version.parent_version_id or ""),
                created_at=version.created_at,
                chat_id=turns.get(version.version_id, (_made_in(version), None))[0],
                summary=turns.get(version.version_id, (None, None))[1],
            )
            for version in versions
        ),
        approved[-1] if approved else None,
    )
