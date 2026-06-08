from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.service import ArtefactApplicationService
from app.domains.artefacts.core.infrastructure.models import Artefact


@dataclass
class ArtefactLifecycleError(Exception):
    status_code: int
    detail: str


class ArtefactLifecycleManager:
    """Read/approve/export operations over artefacts.

    Generation runs directly through the spec pipeline
    (``StudentPackGenerationService`` / the experiment runner), so there is no
    build-job orchestration here.
    """

    def __init__(
        self,
        artefact_service: ArtefactApplicationService | None = None,
    ) -> None:
        self.artefact_service = artefact_service or ArtefactApplicationService()

    async def get_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact:
        artefact = await self.artefact_service.get_artefact(db=db, artefact_id=artefact_id)
        if artefact is None:
            raise ArtefactLifecycleError(404, "artefact_not_found")
        return artefact

    async def list_learner_artefacts(
        self,
        *,
        db: AsyncSession,
        learner_id: str | None,
        plan_version_id: str | None,
        limit: int,
        review_status: str | None = None,
    ) -> list[Artefact]:
        if learner_id:
            return await self.artefact_service.list_artefacts_for_student(
                db=db,
                student_id=learner_id,
                limit=limit,
                review_status=review_status,
            )
        if plan_version_id:
            artefact = await self.artefact_service.get_latest_class_level_artefact(
                db=db,
                plan_version_id=plan_version_id,
            )
            return [artefact] if artefact is not None else []
        return []

    async def list_pending_learner_packs(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str | None,
        limit: int,
        owned_plan_version_ids: Sequence[str] | None = None,
    ) -> list[Artefact]:
        return await self.artefact_service.list_pending_learner_artefacts(
            db=db,
            plan_version_id=plan_version_id,
            limit=limit,
            owned_plan_version_ids=owned_plan_version_ids,
        )

    async def approve_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
        reviewed_by: str | None,
    ) -> Artefact:
        artefact = await self.get_artefact(db=db, artefact_id=artefact_id)
        return await self.artefact_service.approve_artefact(
            db=db, artefact=artefact, reviewed_by=reviewed_by
        )

    async def export_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact:
        artefact = await self.get_artefact(db=db, artefact_id=artefact_id)
        return await self.artefact_service.export_review_pack(db=db, artefact=artefact)

    async def resolve_download_manifest_path(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> tuple[Artefact, str]:
        artefact = await self.get_artefact(db=db, artefact_id=artefact_id)
        return await self.artefact_service.resolve_manifest_path(db=db, artefact=artefact)
