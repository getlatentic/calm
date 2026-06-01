from __future__ import annotations

import os

from celery import Celery
from dotenv import load_dotenv

from app.infra.redis_client import get_redis_url

load_dotenv(override=True)


def _celery_url(env_key: str) -> str:
    return os.getenv(env_key, get_redis_url())


celery_app = Celery(
    "plan_to_tutor",
    broker=_celery_url("CELERY_BROKER_URL"),
    backend=_celery_url("CELERY_RESULT_BACKEND"),
)
celery_app.conf.task_track_started = True
celery_app.conf.task_routes = {
    "artefacts.run_build_job": {"queue": "artefacts"},
    "experiments.run_conditioned_execution": {"queue": "artefacts"},
    "assessments.generate_student_pack": {"queue": "artefacts"},
}
celery_app.autodiscover_tasks(
    ["app.domains.artefacts.core", "app.domains.experiments", "app.domains.assessments"]
)

# Register every ORM model so the worker can resolve relationship() string
# targets (e.g. LessonPeriod -> CurriculumSubtopic) before mappers configure.
# Imported last so celery_app is fully defined before the model chain loads.
import app.db.metadata  # noqa: E402,F401
