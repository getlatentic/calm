from __future__ import annotations

import os

from celery import Celery
from celery.signals import worker_process_init
from dotenv import load_dotenv

from app.infra.redis_client import get_redis_url

load_dotenv(override=False)


@worker_process_init.connect
def _configure_dspy_runtime(**_kwargs: object) -> None:
    """Register the replay recorder on the worker's global dspy callbacks.

    The API process wires the recorder in ``app.main``; the Celery worker never
    imports it, so worker-run generations (every experiment condition, base pack,
    student pack) would otherwise call the LLM with no recorder attached and leave
    no replay trace. Configuring it here makes worker generations traceable too.
    """
    import dspy

    from app.config import CONFIG
    from app.domains.replay.application import GenerationReplayRecorder
    from app.infra.dspy_lm import build_dspy_lm

    callbacks = list(getattr(dspy.settings, "callbacks", []) or [])
    if CONFIG.replay_logging and not any(
        isinstance(cb, GenerationReplayRecorder) for cb in callbacks
    ):
        callbacks.append(GenerationReplayRecorder())
    dspy.configure(lm=build_dspy_lm(), callbacks=callbacks)


def _celery_url(env_key: str) -> str:
    return os.getenv(env_key, get_redis_url())


celery_app = Celery(
    "plan_to_tutor",
    broker=_celery_url("CELERY_BROKER_URL"),
    backend=_celery_url("CELERY_RESULT_BACKEND"),
)
celery_app.conf.task_track_started = True
# The worker consumes only `compiler,artefacts`. Celery's built-in default queue
# is `celery`, which nothing consumes — so any task without an explicit route is
# published into a black hole and silently lost (a condition retry stuck there
# stranded an execution in `queued`, 2026-06-16). Make `artefacts` the default so
# an un-routed task is at worst processed (or visibly logged as unregistered),
# never dropped.
celery_app.conf.task_default_queue = "artefacts"
celery_app.conf.task_routes = {
    "experiments.run_conditioned_execution": {"queue": "artefacts"},
    "experiments.retry_condition_run": {"queue": "artefacts"},
    "assessments.generate_student_pack": {"queue": "artefacts"},
    "assessments.synthetic_students": {"queue": "artefacts"},
    "evaluation.synthetic_rate": {"queue": "artefacts"},
    "evaluation.synthetic_teacher": {"queue": "artefacts"},
    "evaluation.synthetic_loop": {"queue": "artefacts"},
}
celery_app.autodiscover_tasks(
    [
        "app.domains.experiments",
        "app.domains.assessments",
        "app.domains.evaluation",
    ]
)

# Register every ORM model so the worker can resolve relationship() string
# targets (e.g. LessonPeriod -> CurriculumSubtopic) before mappers configure.
# Imported last so celery_app is fully defined before the model chain loads.
import app.db.metadata  # noqa: E402,F401
