"""A content item's versions, kept in ``content_versions``: every change adds one.

The artefact row holds the version learners see. While no version is approved that is the latest
one; once one is approved, a change becomes a draft version beside it and the approved version
stays what learners see until another is approved.

An item made before versions were kept has none stored: its current body is its first version,
recorded the first time it changes.
"""

from __future__ import annotations

from calm.json_types import JsonObject
from calm.specification.types import ArtefactReviewStatus
from calm.versions import MaterialVersion
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact, ContentVersion


def _version(row: ContentVersion) -> MaterialVersion:
    return MaterialVersion(
        number=row.number,
        based_on=row.based_on,
        created_at=row.created_at,
        created_by=row.created_by,
        chat_id=row.chat_id,
        summary=row.summary,
    )


async def _stored(db: AsyncSession, artefact_id: str) -> list[ContentVersion]:
    rows = await db.scalars(
        select(ContentVersion)
        .where(ContentVersion.artefact_id == artefact_id)
        .order_by(ContentVersion.number)
    )
    return list(rows)


async def _record_current(db: AsyncSession, artefact: Artefact) -> None:
    """Keep the body the item has now as its version, when no version of it is stored yet."""
    stored = await db.scalar(
        select(func.count())
        .select_from(ContentVersion)
        .where(ContentVersion.artefact_id == artefact.artefact_id)
    )
    if stored:
        return
    db.add(
        ContentVersion(
            artefact_id=artefact.artefact_id,
            number=artefact.version,
            manifest=artefact.manifest or {},
            created_at=artefact.created_at,
        )
    )
    await db.flush()


async def record_first_version(
    db: AsyncSession,
    artefact: Artefact,
    chat_id: str | None,
    *,
    parts: JsonObject | None = None,
) -> None:
    """Keep a new item's first version, made in ``chat_id`` and written in ``parts``."""
    db.add(
        ContentVersion(
            artefact_id=artefact.artefact_id,
            number=artefact.version,
            manifest=artefact.manifest or {},
            chat_id=chat_id,
            parts=parts,
        )
    )
    await db.flush()


async def record_version(
    db: AsyncSession,
    artefact: Artefact,
    manifest: JsonObject,
    *,
    based_on: int | None = None,
    chat_id: str | None = None,
    summary: str | None = None,
    review: JsonObject | None = None,
    by: str | None = None,
    publish: bool = False,
    parts: JsonObject | None = None,
) -> int:
    """Add a version of the item, made from ``based_on`` (the version learners see, if none).

    ``artefact`` must be locked for update by the caller. While no version is approved, or when
    ``publish`` (an item whose body lives outside the row, such as a class test's questions), the
    new version becomes what the row holds, waiting for review. ``parts`` are the parts a draft
    wrote it in. Answers its number.
    """
    await _record_current(db, artefact)
    latest = await db.scalar(
        select(func.max(ContentVersion.number)).where(
            ContentVersion.artefact_id == artefact.artefact_id
        )
    )
    number = int(latest or 0) + 1
    db.add(
        ContentVersion(
            artefact_id=artefact.artefact_id,
            number=number,
            manifest=manifest,
            based_on=artefact.version if based_on is None else based_on,
            chat_id=chat_id,
            summary=summary[:512] if summary else None,
            review=review,
            created_by=by,
            parts=parts,
        )
    )
    if publish or artefact.review_status != ArtefactReviewStatus.APPROVED:
        artefact.manifest = manifest
        artefact.version = number
        artefact.review_status = ArtefactReviewStatus.PENDING
    await db.flush()
    return number


async def versions_of(db: AsyncSession, artefact: Artefact) -> list[MaterialVersion]:
    """Every version of the item, oldest first; an item with none stored has its current one."""
    rows = await _stored(db, artefact.artefact_id)
    if rows:
        return [_version(row) for row in rows]
    return [MaterialVersion(number=artefact.version, based_on=None, created_at=artefact.created_at)]


async def version_body(db: AsyncSession, artefact: Artefact, number: int) -> JsonObject | None:
    """The body of one version, or none when the item has no such version."""
    row = await db.scalar(
        select(ContentVersion).where(
            ContentVersion.artefact_id == artefact.artefact_id, ContentVersion.number == number
        )
    )
    if row is not None:
        return row.manifest
    return (artefact.manifest or {}) if number == artefact.version else None


async def version_parts(db: AsyncSession, artefact_id: str, number: int) -> JsonObject | None:
    """The parts a draft wrote one version in; none for a version no draft wrote."""
    parts: JsonObject | None = await db.scalar(
        select(ContentVersion.parts).where(
            ContentVersion.artefact_id == artefact_id, ContentVersion.number == number
        )
    )
    return parts


async def publish_version(db: AsyncSession, artefact: Artefact, number: int) -> bool:
    """Make a stored version what the row holds, for approving it; whether that version exists.

    ``artefact`` must be locked for update by the caller.
    """
    body = await version_body(db, artefact, number)
    if body is None:
        return False
    artefact.manifest = body
    artefact.version = number
    review = await db.scalar(
        select(ContentVersion.review).where(
            ContentVersion.artefact_id == artefact.artefact_id, ContentVersion.number == number
        )
    )
    if review is not None:
        artefact.artefact_refs = {
            **(artefact.artefact_refs or {}),
            "review": {**review, "version": number},
        }
    return True


async def drafts_after_approval(
    db: AsyncSession, artefacts: list[Artefact]
) -> dict[str, ContentVersion]:
    """For each approved item with a newer version, its newest version: what its teacher reviews.

    One query for the whole list, so a page of content costs no more than one read per page.
    """
    approved = {
        artefact.artefact_id: artefact.version
        for artefact in artefacts
        if artefact.review_status == ArtefactReviewStatus.APPROVED
    }
    if not approved:
        return {}
    newest = (
        select(ContentVersion.artefact_id, func.max(ContentVersion.number).label("number"))
        .where(ContentVersion.artefact_id.in_(approved))
        .group_by(ContentVersion.artefact_id)
        .subquery()
    )
    rows = await db.scalars(
        select(ContentVersion).join(
            newest,
            (newest.c.artefact_id == ContentVersion.artefact_id)
            & (newest.c.number == ContentVersion.number),
        )
    )
    return {row.artefact_id: row for row in rows if row.number > approved[row.artefact_id]}
