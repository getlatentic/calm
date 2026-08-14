"""Celery task: synthetic LLM-as-judge rating of an experiment's packets.

Browser-triggered; multi-call (one judge call per packet x persona), so it runs in the
background on the artefacts queue. The async core is a plain function for direct use.
"""

from __future__ import annotations

import logging

from app.infra.litellm_worker import (  # noqa: E402
    disable_litellm_telemetry,
    reset_litellm_logging_worker,
)

disable_litellm_telemetry()

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.infra.celery_app import celery_app  # noqa: E402
from app.infra.worker_async import run_in_worker  # noqa: E402

logger = logging.getLogger(__name__)


async def synthetic_rate_async(experiment_id: str, personas: list[str] | None) -> None:
    from app.domains.evaluation.application.synthetic_rater import rate_experiment
    from app.domains.evaluation.infrastructure.sqlalchemy_evaluation_store import (
        SqlAlchemyEvaluationStore,
    )
    from app.domains.experiments.application.synthetic_progress import (
        publish_synthetic_progress,
    )

    def on_progress(event: dict) -> None:
        publish_synthetic_progress(experiment_id, {**event, "flow": "ratings"})

    async with AsyncSessionLocal() as db:
        try:
            await rate_experiment(
                db,
                identity_store=SqlAlchemyEvaluationStore(db),
                experiment_id=experiment_id,
                personas=personas,
                on_progress=on_progress,
            )
        except Exception:  # noqa: BLE001 - best-effort; never crash the worker
            logger.exception("synthetic rating failed: experiment=%s", experiment_id)
            on_progress({"type": "error", "phase": "ratings", "message": "synthetic rating failed"})


@celery_app.task(name="evaluation.synthetic_rate")
def synthetic_rate(experiment_id: str, personas: list[str] | None = None) -> None:
    """Browser-triggered: synthetically rate every packet of an experiment."""
    reset_litellm_logging_worker()
    run_in_worker(synthetic_rate_async(experiment_id, personas))


async def synthetic_teacher_async(experiment_id: str, max_rounds: int) -> None:
    from app.domains.evaluation.application.synthetic_teacher import review_experiment
    from app.domains.experiments.application.synthetic_progress import (
        publish_synthetic_progress,
    )

    def on_progress(event: dict) -> None:
        publish_synthetic_progress(experiment_id, {**event, "flow": "teacher_review"})

    async with AsyncSessionLocal() as db:
        try:
            await review_experiment(
                db, experiment_id=experiment_id, max_rounds=max_rounds, on_progress=on_progress
            )
        except Exception:  # noqa: BLE001 - best-effort; never crash the worker
            logger.exception("synthetic teacher review failed: experiment=%s", experiment_id)
            on_progress(
                {"type": "error", "phase": "teacher_review", "message": "synthetic teacher failed"}
            )


@celery_app.task(name="evaluation.synthetic_teacher")
def synthetic_teacher(experiment_id: str, max_rounds: int = 2) -> None:
    """Browser-triggered: synthetically teacher-review every pending pack of an experiment."""
    reset_litellm_logging_worker()
    run_in_worker(synthetic_teacher_async(experiment_id, max_rounds))


async def synthetic_loop_async(
    experiment_id: str, max_rounds: int, personas: list[str] | None
) -> None:
    from app.domains.evaluation.application.synthetic_loop import run_synthetic_loop
    from app.domains.evaluation.infrastructure.sqlalchemy_evaluation_store import (
        SqlAlchemyEvaluationStore,
    )
    from app.domains.experiments.application.synthetic_progress import (
        publish_synthetic_progress,
    )
    from app.domains.experiments.infrastructure.sqlalchemy_experiment_store import (
        SqlAlchemyExperimentStore,
    )

    def on_progress(event: dict) -> None:
        publish_synthetic_progress(experiment_id, {"flow": event.get("phase", "loop"), **event})

    async with AsyncSessionLocal() as db:
        try:
            await run_synthetic_loop(
                db,
                identity_store=SqlAlchemyEvaluationStore(db),
                packet_export_store=SqlAlchemyExperimentStore(db),
                experiment_id=experiment_id,
                max_rounds=max_rounds,
                personas=personas,
                on_progress=on_progress,
            )
        except Exception:  # noqa: BLE001 - best-effort; never crash the worker
            logger.exception("synthetic loop failed: experiment=%s", experiment_id)
            on_progress({"type": "error", "phase": "loop", "message": "synthetic loop failed"})


@celery_app.task(name="evaluation.synthetic_loop")
def synthetic_loop(
    experiment_id: str, max_rounds: int = 2, personas: list[str] | None = None
) -> None:
    """Browser-triggered: run the full synthetic evaluation loop (review -> export -> rate)."""
    reset_litellm_logging_worker()
    run_in_worker(synthetic_loop_async(experiment_id, max_rounds, personas))
