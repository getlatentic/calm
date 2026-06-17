"""Celery task: auto-generate a student's personalised pack on assessment submit.

Generation is multi-call (C3 base + P1), so it runs in the background on the
artefacts queue. The result is a pending learner-level artefact awaiting teacher
review. The async core is a plain function so it can be invoked directly in tests.
"""

from __future__ import annotations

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
from app.infra.litellm_worker import reset_litellm_logging_worker  # noqa: E402
from app.infra.worker_async import run_in_worker  # noqa: E402

logger = logging.getLogger(__name__)


async def generate_student_pack_async(student_id: str, plan_version_id: str) -> None:
    async with AsyncSessionLocal() as db:
        try:
            await StudentPackGenerationService().generate_for_student(
                db=db, student_id=student_id, plan_version_id=plan_version_id
            )
        except Exception:
            # Surface the failure instead of swallowing it. Swallowing left the Celery task
            # recorded as SUCCESS for a pack that was never produced — a failed generation was
            # indistinguishable from a never-run one and invisible in flower/ops. Re-raising
            # records a FAILURE (run_in_worker propagates; its finally still disposes the pool,
            # so the worker survives) and the teacher's existing per-student regenerate recovers
            # it. A persisted failed-vs-pending status for the teacher UI + safe auto-retry are a
            # follow-up: they need a generation-status row and the per-(student,plan) dup-guard.
            logger.exception(
                "student pack generation failed: student=%s plan=%s",
                student_id,
                plan_version_id,
            )
            raise


@celery_app.task(name="assessments.generate_student_pack")
def generate_student_pack(student_id: str, plan_version_id: str) -> None:
    """Celery entrypoint — run the async generation in the worker."""
    reset_litellm_logging_worker()
    run_in_worker(generate_student_pack_async(student_id, plan_version_id))


async def synthetic_students_async(
    plan_version_id: str, n_students: int, class_id: str | None, experiment_id: str | None
) -> None:
    from app.domains.assessments.application.synthetic_student import answer_diagnostic
    from app.domains.experiments.application.synthetic_progress import (
        publish_synthetic_progress,
    )

    def on_progress(event: dict) -> None:
        if experiment_id:
            publish_synthetic_progress(experiment_id, {**event, "flow": "students"})

    async with AsyncSessionLocal() as db:
        try:
            await answer_diagnostic(
                db,
                plan_version_id=plan_version_id,
                n_students=n_students,
                class_id=class_id,
                on_progress=on_progress,
            )
        except Exception:  # noqa: BLE001 - best-effort; never crash the worker
            logger.exception("synthetic students failed: plan=%s", plan_version_id)
            on_progress({"type": "error", "phase": "students", "message": "synthetic run failed"})


@celery_app.task(name="assessments.synthetic_students")
def synthetic_students(
    plan_version_id: str,
    n_students: int = 4,
    class_id: str | None = None,
    experiment_id: str | None = None,
) -> None:
    """Browser-triggered: N synthetic students answer the lesson's diagnostic."""
    reset_litellm_logging_worker()
    run_in_worker(synthetic_students_async(plan_version_id, n_students, class_id, experiment_id))
