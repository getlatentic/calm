"""Main FastAPI application."""

from dotenv import load_dotenv

load_dotenv(override=False)

# Disable background logging/telemetry to prevent Uvicorn hang on shutdown
import asyncio  # noqa: E402
import logging  # noqa: E402
import os  # noqa: E402

import dspy  # noqa: E402

os.environ["LITELLM_TELEMETRY"] = "False"
from app.infra.litellm_worker import disable_litellm_telemetry  # noqa: E402

disable_litellm_telemetry()

from collections.abc import AsyncGenerator  # noqa: E402
from contextlib import asynccontextmanager  # noqa: E402
from pathlib import Path  # noqa: E402

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

from app.config import CONFIG  # noqa: E402
from app.cors import build_cors_origin_regex  # noqa: E402
from app.db.bootstrap_schema import ensure_runtime_schema  # noqa: E402
from app.db.metadata import target_metadata  # noqa: F401,E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefact_revision.api.routes import (  # noqa: E402
    router as artefact_revision_router,
)
from app.domains.artefacts.core.api.routes import router as artefacts_router  # noqa: E402
from app.domains.artefacts.types.lesson_plan.drafting.application.runtime import (  # noqa: E402
    DspyStatusLogger,
)
from app.domains.artefacts.types.lesson_plan.drafting.application.runtime.status import (  # noqa: E402
    DspyStatusMessageProvider,
)
from app.domains.assessments.api.routes import router as assessments_router  # noqa: E402
from app.domains.assessments.api.study_classwork import (  # noqa: E402
    router as study_classwork_router,
)
from app.domains.attachments.api.routes import router as attachments_router  # noqa: E402
from app.domains.content.api.routes import router as content_router  # noqa: E402
from app.domains.curriculum.api.routes import router as curriculum_router  # noqa: E402
from app.domains.evaluation.api.routes import router as evaluation_router  # noqa: E402
from app.domains.evaluation.api.study_ratings import router as study_ratings_router  # noqa: E402
from app.domains.events.api.routes import router as events_router  # noqa: E402
from app.domains.events.api.summary_routes import router as event_summary_router  # noqa: E402
from app.domains.experiments.api.investigation_routes import (  # noqa: E402
    router as investigation_router,
)
from app.domains.experiments.api.record_routes import (  # noqa: E402
    router as experiment_record_router,
)
from app.domains.experiments.api.routes import router as experiments_router  # noqa: E402
from app.domains.expert_content.api.routes import router as expert_content_router  # noqa: E402
from app.domains.figures.api.routes import router as figures_router  # noqa: E402
from app.domains.jobs.api.routes import router as jobs_router  # noqa: E402
from app.domains.learners.api.routes import router as learners_router  # noqa: E402
from app.domains.ops.api.routes import router as ops_router  # noqa: E402
from app.domains.replay.api.routes import router as replay_router  # noqa: E402
from app.domains.replay.application import GenerationReplayRecorder  # noqa: E402
from app.domains.school.api.routes import router as school_router  # noqa: E402
from app.domains.teaching.api.routes import router as teaching_router  # noqa: E402
from app.domains.tutor.api.routes import router as tutor_router  # noqa: E402
from app.domains.users.api.routes import router as auth_router  # noqa: E402
from app.infra.dspy_lm import build_dspy_lm  # noqa: E402
from app.infra.jobs.claims import JobClaims, this_runner  # noqa: E402
from app.infra.jobs.runner import Runner  # noqa: E402
from app.shared.concluded import ConcludedLessonError  # noqa: E402

lesson_plan_callbacks = list(getattr(dspy.settings, "callbacks", []) or [])
if CONFIG.lesson_plan.dspy_status_logging and not any(
    isinstance(callback, DspyStatusLogger) for callback in lesson_plan_callbacks
):
    lesson_plan_callbacks.append(
        DspyStatusLogger(
            logger=logging.getLogger(
                "app.domains.artefacts.types.lesson_plan.drafting.application.runtime.status"
            ),
            provider=DspyStatusMessageProvider(),
        )
    )

# Replay log: persist every LM call to the DB (replaces mlflow's tracking role).
if CONFIG.replay_logging and not any(
    isinstance(callback, GenerationReplayRecorder) for callback in lesson_plan_callbacks
):
    lesson_plan_callbacks.append(GenerationReplayRecorder())

dspy.configure(
    lm=build_dspy_lm(),
    callbacks=lesson_plan_callbacks,
)

if CONFIG.lesson_plan.rlm_verbose:
    logging.getLogger("dspy.predict.rlm").setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    async with AsyncSessionLocal() as db:
        await ensure_runtime_schema(session=db)
    # Background work runs beside the API: the runner claims queued jobs and runs each in a
    # process of its own, so a long generation never holds up a request.
    claims = JobClaims(
        AsyncSessionLocal, runner=this_runner(), lease_seconds=CONFIG.jobs.lease_seconds
    )
    runner = Runner(claims, CONFIG.jobs)
    running = asyncio.create_task(runner.run())
    yield
    runner.stop()
    await running


app = FastAPI(title="Backend API", version="0.1.0", lifespan=lifespan)

# The deployed frontend is a separate origin (static SPA on Cloudflare
# Pages/Workers). CORS_ALLOWED_ORIGINS is a comma/whitespace-separated list of
# origin patterns the deploy supplies (see app/cors.py) — exact origins or `*`
# wildcards, e.g. `https://*.example.com`. No origins are hardcoded here;
# localhost on any port is always allowed for dev.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=build_cors_origin_regex(os.environ.get("CORS_ALLOWED_ORIGINS", "")),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Local cache of textbook figures (so rendering does not depend on the external textbook
# CDN). Served at /static/figures/<filename>; the frontend rewrites remote figure URLs to
# this mount, falling back to the original URL if a local copy is missing.
_STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
app.mount("/static", StaticFiles(directory=str(_STATIC_DIR)), name="static")


@app.exception_handler(ConcludedLessonError)
async def _concluded_lesson_handler(_request: Request, exc: ConcludedLessonError) -> JSONResponse:
    """A write reached a concluded study's record → 409; the record stays as it was."""
    return JSONResponse(status_code=409, content={"detail": exc.detail})


app.include_router(auth_router)
app.include_router(assessments_router)
app.include_router(attachments_router)
app.include_router(artefacts_router)
app.include_router(artefact_revision_router)
app.include_router(content_router)
app.include_router(curriculum_router)
app.include_router(evaluation_router)
app.include_router(study_ratings_router)
app.include_router(figures_router)
app.include_router(study_classwork_router)
app.include_router(events_router)
app.include_router(event_summary_router)
app.include_router(expert_content_router)
# Before experiments_router so /experiments/investigations isn't captured by
# /experiments/{experiment_id}.
app.include_router(investigation_router)
app.include_router(experiments_router)
app.include_router(experiment_record_router)
app.include_router(jobs_router)
app.include_router(learners_router)
app.include_router(ops_router)
app.include_router(replay_router)
app.include_router(school_router)
app.include_router(teaching_router)
app.include_router(tutor_router)


@app.get("/")
async def root() -> dict[str, str]:
    return {"message": "Backend API is running"}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "healthy"}
