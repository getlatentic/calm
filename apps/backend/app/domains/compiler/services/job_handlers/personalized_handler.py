"""Personalized compilation handler - compiles with student context."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.compiler.models.compiler import CompilerJob, StudyPack
from app.domains.compiler.services.compiler_service import CompilerService
from app.domains.compiler.services.status_publisher import publish_job_status_async
from app.domains.personalization.models import PersonalizationProgram
from app.domains.plans.models.plans import PlanVersion


class PersonalizedCompileHandler:
    """Handles personalized compilation with student profile and program IR."""

    def __init__(self, compiler_service: CompilerService | None = None) -> None:
        self.compiler_service = compiler_service or CompilerService()

    async def execute(
        self,
        db: AsyncSession,
        job: CompilerJob,
    ) -> StudyPack:
        """Compile with student personalization context."""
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

            # Fetch program IR if available
            program_ir = None
            student_id = job.student_id
            if job.program_id:
                prog_result = await db.execute(
                    select(PersonalizationProgram).filter(
                        PersonalizationProgram.program_id == job.program_id
                    )
                )
                program = prog_result.scalars().first()
                if program is None:
                    raise ValueError("program_not_found")
                program_ir = program.program_ir_json
                if student_id is None:
                    student_id = program.student_id

            # Compile with personalization context
            pack = await self.compiler_service.compile_plan_version(
                db,
                plan_version,
                job_id=job.job_id,
                student_id=student_id,
                program_id=job.program_id,
                program_ir=program_ir,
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
