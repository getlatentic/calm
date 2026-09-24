"""Celery task: generate a student's personalised pack once its gate has queued it.

Generation is multi-call (C3 base + P1), so it runs in the background on the
artefacts queue. The result is a pending learner-level artefact awaiting teacher
review. The async core is a plain function so it can be invoked directly in tests.
"""

from __future__ import annotations

import logging

from app.infra.litellm_worker import (  # noqa: E402
    disable_litellm_telemetry,
    reset_litellm_logging_worker,
)

disable_litellm_telemetry()

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (  # noqa: E501,E402  # noqa: E501
    StudentPackGenerationError,
)
from app.domains.artefacts.types.post_class_review_pack.domain.pipeline import (  # noqa: E402
    pipeline_that_wrote,
)
from app.domains.artefacts.types.post_class_review_pack.domain.types import (  # noqa: E402
    StudentPackGenerationStatus,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.lesson_pack import (  # noqa: E402
    the_lessons_approved_class_pack,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (  # noqa: E402
    build_generation_job_service,
    build_student_pack_service,
)
from app.infra.celery_app import celery_app  # noqa: E402
from app.infra.worker_async import run_in_worker  # noqa: E402

logger = logging.getLogger(__name__)


async def generate_student_pack_async(generation_id: str) -> None:
    """Claim the generation job, produce the pack, and record the terminal status.

    Mirrors the experiment-execution worker: claim under a row lock (skip if terminal,
    take over a crashed RUNNING), generate, then finalize SUCCEEDED (+ the produced pack
    id) or FAILED (+ error). A failure is now a persisted FAILED job — visible to the
    teacher — instead of an opaque "no pack appeared", and it still re-raises so Celery
    records the failure too.
    """
    async with AsyncSessionLocal() as db:
        jobs = build_generation_job_service()
        claimed = await jobs.claim(db, generation_id)
        if claimed is None:
            return
        # Snapshot the inputs before any rollback can expire the ORM row.
        student_id = claimed.student_id
        plan_version_id = claimed.plan_version_id
        try:
            # A learner's pack is personalised by the version that wrote the class pack it adapts;
            # with no approved class pack, generation refuses (class_pack_not_approved).
            class_pack = await the_lessons_approved_class_pack(db, plan_version_id)
            pipeline = pipeline_that_wrote(class_pack.artefact_refs if class_pack else None)
            artefact = await build_student_pack_service(pipeline).generate_for_student(
                db=db, student_id=student_id, plan_version_id=plan_version_id
            )
        except Exception as exc:
            # Discard any partial generation (and clear a failed-flush state) before the
            # finalize re-reads the job, so its terminal write lands on a clean session.
            await db.rollback()
            category = (
                "inputs_missing" if isinstance(exc, StudentPackGenerationError) else "generation"
            )
            await jobs.finalize(
                db,
                generation_id,
                status=StudentPackGenerationStatus.FAILED,
                error=str(exc)[:500],
                error_category=category,
            )
            logger.exception(
                "student pack generation failed: generation=%s student=%s plan=%s",
                generation_id,
                student_id,
                plan_version_id,
            )
            raise
        await jobs.finalize(
            db,
            generation_id,
            status=StudentPackGenerationStatus.SUCCEEDED,
            produced_artefact_id=artefact.artefact_id,
        )


@celery_app.task(
    name="assessments.generate_student_pack",
    # acks_late + reject_on_worker_lost: a generation killed mid-flight (OOM, deploy)
    # is redelivered rather than lost; the claim then takes over the stale RUNNING job.
    acks_late=True,
    reject_on_worker_lost=True,
)
def generate_student_pack(generation_id: str) -> None:
    """Celery entrypoint — run the async generation in the worker."""
    reset_litellm_logging_worker()
    run_in_worker(generate_student_pack_async(generation_id))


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
