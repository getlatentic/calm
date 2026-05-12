from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.service import ArtefactApplicationService
from app.domains.artefacts.core.infrastructure.models import ArtefactBuildJob


class ArtefactJobRunner:
    def __init__(
        self,
        artefact_service: ArtefactApplicationService | None = None,
    ) -> None:
        self.artefact_service = artefact_service or ArtefactApplicationService()

    async def run(
        self,
        db: AsyncSession,
        job: ArtefactBuildJob,
        max_retries: int = 1,
        status_callback: Callable[[ArtefactBuildJob], None] | None = None,
    ) -> ArtefactBuildJob:
        attempts = 0
        while attempts < max_retries:
            attempts += 1
            try:
                await self.artefact_service.run_build_job(db=db, job=job)
                if status_callback is not None:
                    status_callback(job)
                return job
            except Exception as exc:
                if attempts >= max_retries:
                    job.status = "failed"
                    job.error_message = str(exc)
                    job.updated_at = datetime.now(timezone.utc)
                    await db.commit()
                    await db.refresh(job)
                    if status_callback is not None:
                        status_callback(job)
                    break
        return job
