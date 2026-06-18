from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.definitions import (
    AuthoredArtefactDefinition,
)
from app.domains.artefacts.core.domain.registry import ArtefactTypeRegistry
from app.domains.artefacts.core.domain.types import (
    DEFAULT_ARTEFACT_TYPE,
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.artefact_store import ArtefactStore
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.shared.time import utc_now

MANIFEST_PATH_KEY = "manifest_path"


@dataclass
class ArtefactApplicationError(Exception):
    status_code: int
    detail: str


class ArtefactApplicationService:
    """Read/approve/export operations over persisted artefacts. Artefact *generation*.

    lives in the spec pipeline (StudentPackGenerationService / the experiment runner),
    not here — there is no build-job rendering path.
    """

    def __init__(
        self,
        repository: ArtefactRepository | None = None,
        registry: ArtefactTypeRegistry | None = None,
        artefact_store: ArtefactStore | None = None,
    ) -> None:
        self.repository = repository or ArtefactRepository()
        self.registry = registry or self._default_registry()
        self.artefact_store = artefact_store or ArtefactStore()

    def _default_registry(self) -> ArtefactTypeRegistry:
        registry = ArtefactTypeRegistry()
        registry.register(
            AuthoredArtefactDefinition(
                artefact_type=ArtefactType.LESSON_PLAN,
                lifecycle_owner="artefacts.types.lesson_plan",
                drafting_owner="artefacts.types.lesson_plan.drafting",
            )
        )
        registry.register(
            AuthoredArtefactDefinition(
                artefact_type=ArtefactType.LESSON_NOTE,
                lifecycle_owner="artefacts.types.lesson_note",
                drafting_owner="artefacts.types.lesson_note",
            )
        )
        return registry

    async def get_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact | None:
        return await self.repository.get_artefact(db, artefact_id)

    async def list_artefacts_for_student(
        self,
        *,
        db: AsyncSession,
        student_id: str,
        limit: int,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
        review_status: str | None = None,
    ) -> list[Artefact]:
        return await self.repository.list_artefacts_for_student(
            db,
            artefact_type=artefact_type,
            student_id=student_id,
            limit=limit,
            review_status=review_status,
        )

    async def list_pending_learner_artefacts(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str | None,
        limit: int,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
        owned_plan_version_ids: Sequence[str] | None = None,
    ) -> list[Artefact]:
        return await self.repository.list_pending_learner_artefacts(
            db,
            artefact_type=artefact_type,
            plan_version_id=plan_version_id,
            limit=limit,
            owned_plan_version_ids=owned_plan_version_ids,
        )

    async def approve_artefact(
        self,
        *,
        db: AsyncSession,
        artefact: Artefact,
        reviewed_by: str | None,
        expected_version: int | None = None,
    ) -> Artefact:
        # Re-read the row FOR UPDATE before mutating so the approval serializes against a
        # concurrent in-place revise: otherwise approve mutated a (possibly stale) snapshot and
        # could clobber a just-revised manifest or stamp APPROVED on content it never saw.
        target = await self.repository.get_artefact_for_update(db, artefact.artefact_id) or artefact
        # Optimistic concurrency: if the caller says which version it reviewed and the row has
        # moved on (a revise, or another approve, landed since they loaded it), refuse — the lock
        # alone only stops a torn write, not a blind approve of content the teacher never saw.
        if expected_version is not None and target.version != expected_version:
            await db.rollback()
            raise ArtefactApplicationError(409, "artefact_changed")
        target.review_status = ArtefactReviewStatus.APPROVED
        target.reviewed_at = utc_now()
        target.reviewed_by = reviewed_by
        target.version = target.version + 1
        await db.commit()
        await db.refresh(target)
        return target

    async def get_latest_class_level_artefact(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
    ) -> Artefact | None:
        return await self.repository.get_latest_artefact_for_plan_version(
            db,
            artefact_type=artefact_type,
            scope=ArtefactScope.CLASS_LEVEL,
            plan_version_id=plan_version_id,
        )

    async def export_review_pack(self, *, db: AsyncSession, artefact: Artefact) -> Artefact:
        artefact.artefact_refs = self.artefact_store.export_review_pack(
            artefact.artefact_id,
            artefact.manifest,
        )
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def resolve_manifest_path(
        self,
        *,
        db: AsyncSession,
        artefact: Artefact,
    ) -> tuple[Artefact, str]:
        manifest_path = self._existing_manifest_path(artefact)
        if manifest_path is None:
            artefact = await self.export_review_pack(db=db, artefact=artefact)
            manifest_path = self._existing_manifest_path(artefact)
        if manifest_path is None:
            raise ArtefactApplicationError(500, "export_failed")
        return artefact, manifest_path

    def _existing_manifest_path(self, artefact: Artefact) -> str | None:
        if not artefact.artefact_refs:
            return None
        manifest_path = artefact.artefact_refs.get(MANIFEST_PATH_KEY)
        if not manifest_path:
            return None
        if not Path(str(manifest_path)).exists():
            return None
        return str(manifest_path)
