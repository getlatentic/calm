"""Compiler job runner - dispatches to appropriate handler based on job_type."""
from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.compiler.models.compiler import CompilerJob
from app.domains.compiler.services.job_handlers import get_handler


class CompilerJobRunner:
    """Dispatches compiler jobs to the appropriate handler based on job_type."""

    async def run(
        self,
        db: AsyncSession,
        job: CompilerJob,
        max_retries: int = 1,
    ) -> CompilerJob:
        """Run the job using the appropriate handler for its job_type."""
        attempts = 0

        while attempts < max_retries:
            attempts += 1
            try:
                handler = get_handler(job.job_type)
                await handler.execute(db, job)
                return job
            except Exception:
                if attempts >= max_retries:
                    break

        # If we exhausted retries, the job status is already set to failed by handler
        return job
