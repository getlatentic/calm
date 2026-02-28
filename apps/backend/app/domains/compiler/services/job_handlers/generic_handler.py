"""Generic compilation handler - compiles plan without personalization."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.compiler.models.compiler import CompilerJob, TutoringPack
from app.domains.compiler.services.compiler_service import CompilerService
from app.domains.compiler.services.status_publisher import publish_job_status_async
from app.domains.plans.models.plans import PlanVersion


class GenericCompileHandler:
    """Handles generic plan compilation without student personalization."""

    def __init__(self, compiler_service: CompilerService | None = None) -> None:
        self.compiler_service = compiler_service or CompilerService()

    async def execute(
        self,
        db: AsyncSession,
        job: CompilerJob,
    ) -> TutoringPack:
        """Compile the plan version as-is."""
        # Update status to running
        job.status = "running"
        job.attempts = (job.attempts or 0) + 1
        job.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(job)
        await publish_job_status_async(job)

        try:
            # Fetch plan version
            result = await db.execute(
                select(PlanVersion).filter(PlanVersion.version_id == job.plan_version_id)
            )
            plan_version = result.scalars().one()

            # Compile without personalization
            pack = await self.compiler_service.compile_plan_version(
                db,
                plan_version,
                job_id=job.job_id,
            )

            # Update job success
            job.status = "succeeded"
            job.pack_id = pack.pack_id
            job.error_message = None
            job.updated_at = datetime.now(timezone.utc)
            await db.commit()
            await db.refresh(job)
            await publish_job_status_async(job)

            return pack

        except Exception as exc:
            job.status = "failed"
            job.error_message = str(exc)
            job.updated_at = datetime.now(timezone.utc)
            await db.commit()
            await db.refresh(job)
            await publish_job_status_async(job)
            raise
