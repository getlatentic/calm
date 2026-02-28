"""Job handler base protocol."""
from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.compiler.models.compiler import CompilerJob, TutoringPack


class JobHandler(Protocol):
    """Protocol for job handlers."""

    async def execute(
        self,
        db: AsyncSession,
        job: CompilerJob,
    ) -> TutoringPack:
        """Execute the job and return the resulting pack."""
        ...
