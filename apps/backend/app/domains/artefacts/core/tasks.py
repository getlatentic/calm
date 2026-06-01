from __future__ import annotations

import asyncio
import os
from typing import Any, cast

from app.config import CONFIG

os.environ["LITELLM_TELEMETRY"] = str(CONFIG.litellm_telemetry)
import litellm  # noqa: E402

cast(Any, litellm).telemetry = CONFIG.litellm_telemetry
cast(Any, litellm).success_callback = []
cast(Any, litellm).failure_callback = []

from sqlalchemy import select  # noqa: E402

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.core.application.job_runner import ArtefactJobRunner  # noqa: E402
from app.domains.artefacts.core.infrastructure.models import ArtefactBuildJob  # noqa: E402
from app.infra.celery_app import celery_app  # noqa: E402


def _reset_litellm_logging_worker() -> None:
    try:
        from litellm.litellm_core_utils.logging_worker import GLOBAL_LOGGING_WORKER

        GLOBAL_LOGGING_WORKER._queue = None
        GLOBAL_LOGGING_WORKER._worker_task = None
        GLOBAL_LOGGING_WORKER._sem = None
        GLOBAL_LOGGING_WORKER._running_tasks = set()
    except ImportError:
        pass


@celery_app.task(name="artefacts.run_build_job")
def run_artefact_build_job(job_id: str, max_retries: int = 1) -> None:
    _reset_litellm_logging_worker()

    async def _run_async() -> None:
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(ArtefactBuildJob).filter(ArtefactBuildJob.job_id == job_id)
            )
            job = result.scalars().first()
            if job is None:
                return

            runner = ArtefactJobRunner()
            await runner.run(session, job, max_retries=max_retries)

    asyncio.run(_run_async())
