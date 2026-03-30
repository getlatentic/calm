from __future__ import annotations

# Disable LiteLLM telemetry to avoid event loop mismatch errors
import os

os.environ["LITELLM_TELEMETRY"] = "False"
import litellm

litellm.telemetry = False
litellm.success_callback = []
litellm.failure_callback = []

import asyncio  # noqa: E402

from sqlalchemy import select  # noqa: E402

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.compiler.models.compiler import CompilerJob  # noqa: E402
from app.domains.compiler.services.job_runner import CompilerJobRunner  # noqa: E402
from app.infra.celery_app import celery_app  # noqa: E402


def _reset_litellm_logging_worker() -> None:
    """
    Reset LiteLLM's global logging worker queue to prevent event loop mismatch.

    LiteLLM's LoggingWorker creates an asyncio.Queue that gets bound to the
    event loop active at creation time. When Celery tasks call asyncio.run(),
    a new event loop is created, causing a RuntimeError.

    This function resets the worker's internal state so the queue is recreated
    fresh in the new event loop.
    """
    try:
        from litellm.litellm_core_utils.logging_worker import GLOBAL_LOGGING_WORKER
        # Reset the queue and worker task so they get recreated in the new loop
        GLOBAL_LOGGING_WORKER._queue = None
        GLOBAL_LOGGING_WORKER._worker_task = None
        GLOBAL_LOGGING_WORKER._sem = None
        GLOBAL_LOGGING_WORKER._running_tasks = set()
    except ImportError:
        pass  # LiteLLM version doesn't have logging worker


@celery_app.task(name="compiler.run_job")
def run_compiler_job(job_id: str, max_retries: int = 1) -> None:
    # Reset LiteLLM's logging worker before creating new event loop
    _reset_litellm_logging_worker()

    async def _run_async():
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(CompilerJob).filter(CompilerJob.job_id == job_id)
            )
            job = result.scalars().first()
            if job is None:
                return

            runner = CompilerJobRunner()
            await runner.run(session, job, max_retries=max_retries)

    asyncio.run(_run_async())
