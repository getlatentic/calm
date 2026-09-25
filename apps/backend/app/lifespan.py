"""What the API does as it starts and stops."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import CONFIG
from app.db.bootstrap_schema import ensure_runtime_schema
from app.db.session import AsyncSessionLocal
from app.infra.jobs.claims import JobClaims, this_runner
from app.infra.jobs.runner import Runner


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    """Check the schema, then run queued jobs beside the API until it stops.

    The runner claims each job and runs it in a process of its own, so requests are served
    while a long generation runs.
    """
    async with AsyncSessionLocal() as db:
        await ensure_runtime_schema(session=db)
    claims = JobClaims(
        AsyncSessionLocal, runner=this_runner(), lease_seconds=CONFIG.jobs.lease_seconds
    )
    runner = Runner(claims, CONFIG.jobs)
    running = asyncio.create_task(runner.run())
    yield
    runner.stop()
    await running
