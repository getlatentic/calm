"""Celery task: auto-generate a student's personalised pack on assessment submit.

Generation is multi-call (C3 base + P1), so it runs in the background on the
artefacts queue. The result is a pending learner-level artefact awaiting teacher
review. The async core is a plain function so it can be invoked directly in tests.
"""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any, cast

os.environ["LITELLM_TELEMETRY"] = "False"
import litellm  # noqa: E402

cast(Any, litellm).telemetry = False
cast(Any, litellm).success_callback = []
cast(Any, litellm).failure_callback = []

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (  # noqa: E501,E402
    StudentPackGenerationService,
)
from app.infra.celery_app import celery_app  # noqa: E402

logger = logging.getLogger(__name__)


def _reset_litellm_logging_worker() -> None:
    try:
        from litellm.litellm_core_utils.logging_worker import GLOBAL_LOGGING_WORKER

        GLOBAL_LOGGING_WORKER._queue = None
        GLOBAL_LOGGING_WORKER._worker_task = None
        GLOBAL_LOGGING_WORKER._sem = None
        GLOBAL_LOGGING_WORKER._running_tasks = set()
    except ImportError:
        pass


async def generate_student_pack_async(student_id: str, plan_version_id: str) -> None:
    async with AsyncSessionLocal() as db:
        try:
            await StudentPackGenerationService().generate_for_student(
                db=db, student_id=student_id, plan_version_id=plan_version_id
            )
        except Exception:  # noqa: BLE001 - best-effort; never crash the worker
            logger.exception(
                "student pack generation failed: student=%s plan=%s",
                student_id,
                plan_version_id,
            )


@celery_app.task(name="assessments.generate_student_pack")
def generate_student_pack(student_id: str, plan_version_id: str) -> None:
    """Celery entrypoint — run the async generation in the worker."""
    _reset_litellm_logging_worker()
    asyncio.run(generate_student_pack_async(student_id, plan_version_id))
