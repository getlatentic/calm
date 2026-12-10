"""Engine-built content, stored as class-level artefacts like every other content type."""

from __future__ import annotations

from calm.engine.drafting.ports import StoredContent
from calm.json_types import JsonObject
from calm.specification.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from calm.versions import VersionHistory
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.versions import (
    record_first_version,
    record_version,
    version_body,
    version_parts,
    versions_of,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import get_plan_row
from app.domains.artefacts.types.lesson_plan.infrastructure.versions import (
    plan_history,
    plan_versions,
)
from app.shared.ids import PublicIdPrefix, new_public_id


def _revision(ref: object) -> int | None:
    """The spec revision a generator or specification ref records."""
    if not isinstance(ref, dict):
        return None
    revision = ref.get("spec_revision", ref.get("revision"))
    return revision if isinstance(revision, int) else None


def _stored(
    artefact: Artefact, manifest: JsonObject | None, version: int, parts: JsonObject | None
) -> StoredContent:
    refs = artefact.artefact_refs or {}
    revision = _revision(refs.get("generator")) or _revision(refs.get("specification"))
    return StoredContent(
        content_id=artefact.artefact_id,
        kind=artefact.artefact_type,
        plan_version_id=artefact.plan_version_id,
        manifest=manifest or {},
        spec_revision=revision,
        version=version,
        parts=parts,
    )


class SqlAlchemyEngineContent:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get(self, content_id: str) -> StoredContent | None:
        artefact = await self._artefact(content_id)
        if artefact is None:
            return None
        parts = await version_parts(self._db, content_id, artefact.version)
        return _stored(artefact, artefact.manifest, artefact.version, parts)

    async def at_version(self, content_id: str, number: int) -> StoredContent | None:
        artefact = await self._artefact(content_id)
        if artefact is None:
            return None
        body = await version_body(self._db, artefact, number)
        if body is None:
            return None
        return _stored(artefact, body, number, await version_parts(self._db, content_id, number))

    async def history(self, content_id: str) -> VersionHistory | None:
        artefact = await self._artefact(content_id)
        if artefact is None:
            return None
        approved = (
            artefact.version if artefact.review_status == ArtefactReviewStatus.APPROVED else None
        )
        return VersionHistory(tuple(await versions_of(self._db, artefact)), approved)

    async def _artefact(self, content_id: str) -> Artefact | None:
        found: Artefact | None = await self._db.scalar(
            select(Artefact).where(Artefact.artefact_id == content_id)
        )
        return found

    async def add(
        self,
        *,
        kind: str,
        plan_version_id: str,
        manifest: JsonObject,
        refs: JsonObject,
        made_in: str | None = None,
    ) -> str:
        artefact = Artefact(
            artefact_id=new_public_id(PublicIdPrefix.ARTEFACT),
            artefact_type=kind,
            scope=ArtefactScope.CLASS_LEVEL.value,
            plan_version_id=plan_version_id,
            manifest=manifest,
            artefact_refs=refs,
            review_status=ArtefactReviewStatus.PENDING,
        )
        self._db.add(artefact)
        await self._db.flush()
        if made_in is not None:
            await record_first_version(self._db, artefact, made_in)
        return artefact.artefact_id

    async def replace(
        self,
        content_id: str,
        manifest: JsonObject,
        *,
        based_on: int | None = None,
        made_in: str | None = None,
    ) -> None:
        artefact = await self._db.scalar(
            select(Artefact)
            .where(Artefact.artefact_id == content_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if artefact is None:
            raise LookupError(f"content_not_found:{content_id}")
        base = artefact.version if based_on is None else based_on
        if await version_body(self._db, artefact, base) == manifest:
            return
        await record_version(self._db, artefact, manifest, based_on=base, chat_id=made_in)


class SqlAlchemyPlanContent:
    """Lesson plans read as content: the plan's latest version, for the lesson period it is for."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get(self, content_id: str) -> StoredContent | None:
        row = await get_plan_row(self._db, plan_or_version_id=content_id)
        if row is None or row[1].lesson_period_id is None:
            return None
        version, plan = row
        versions = [v.version_id for v in await plan_versions(self._db, plan.plan_id)]
        number = versions.index(version.version_id) + 1 if version.version_id in versions else None
        return _plan_stored(version, plan, number)

    async def at_version(self, content_id: str, number: int) -> StoredContent | None:
        row = await get_plan_row(self._db, plan_or_version_id=content_id)
        if row is None or row[1].lesson_period_id is None:
            return None
        versions = await plan_versions(self._db, row[1].plan_id)
        if not 1 <= number <= len(versions):
            return None
        return _plan_stored(versions[number - 1], row[1], number)

    async def history(self, content_id: str) -> VersionHistory | None:
        row = await get_plan_row(self._db, plan_or_version_id=content_id)
        return None if row is None else await plan_history(self._db, row[1].plan_id)


def _plan_stored(version: PlanVersion, plan: LessonPlan, number: int | None) -> StoredContent:
    return StoredContent(
        content_id=plan.plan_id,
        kind=ArtefactType.LESSON_PLAN.value,
        plan_version_id=version.version_id,
        manifest=version.session_plan or {},
        spec_revision=None,
        session_id=str(plan.lesson_period_id),
        version=number,
    )
