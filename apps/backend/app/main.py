"""Main FastAPI application."""

from dotenv import load_dotenv

load_dotenv(override=True)

# Disable background logging/telemetry to prevent Uvicorn hang on shutdown
import logging  # noqa: E402
import os  # noqa: E402
from typing import Any, cast  # noqa: E402

import dspy  # noqa: E402

os.environ["LITELLM_TELEMETRY"] = "False"
import litellm  # noqa: E402

# litellm ships no type stubs; cast to Any to monkeypatch its module attributes
# (mirrors the same pattern in app/domains/experiments/tasks.py).
cast(Any, litellm).telemetry = False
cast(Any, litellm).success_callback = []
cast(Any, litellm).failure_callback = []

from collections.abc import AsyncIterator  # noqa: E402
from contextlib import asynccontextmanager  # noqa: E402
from pathlib import Path  # noqa: E402

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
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
from app.domains.curriculum.api.routes import router as curriculum_router  # noqa: E402
from app.domains.evaluation.api.routes import router as evaluation_router  # noqa: E402
from app.domains.events.api.routes import router as events_router  # noqa: E402
from app.domains.experiments.api.investigation_routes import (  # noqa: E402
    router as investigation_router,
)
from app.domains.experiments.api.routes import router as experiments_router  # noqa: E402
from app.domains.expert_content.api.routes import router as expert_content_router  # noqa: E402
from app.domains.learners.api.routes import router as learners_router  # noqa: E402
from app.domains.replay.api.routes import router as replay_router  # noqa: E402
from app.domains.replay.application import GenerationReplayRecorder  # noqa: E402
from app.domains.school.api.routes import router as school_router  # noqa: E402
from app.domains.teaching.api.routes import router as teaching_router  # noqa: E402
from app.domains.tutor.api.routes import router as tutor_router  # noqa: E402
from app.domains.users.api.routes import router as auth_router  # noqa: E402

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
    lm=dspy.LM(model=CONFIG.dspy_model),
    callbacks=lesson_plan_callbacks,
)

if CONFIG.lesson_plan.rlm_verbose:
    logging.getLogger("dspy.predict.rlm").setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with AsyncSessionLocal() as db:
        await ensure_runtime_schema(session=db)
    yield
    # Shutdown logic if any


app = FastAPI(title="Backend API", version="0.1.0", lifespan=lifespan)

# The deployed frontend is a separate origin (static SPA on Cloudflare
# Pages/Workers), so production must name it in CORS_ALLOWED_ORIGINS
# (comma-separated). Localhost dev servers stay allowed by default.
_cors_extra_origins = [
    origin.strip()
    for origin in os.environ.get("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

# Cloudflare Pages serves every preview/branch deploy on its own subdomain
# (`<hash>.<project>.pages.dev`), which a fixed origin list can't enumerate.
# CORS_ALLOWED_ORIGIN_REGEX lets the deploy allow a whole project's previews
# (e.g. `https://([a-z0-9-]+\.)?lpcg\.pages\.dev`) without listing each hash.
# Localhost (any port) is always allowed for dev; the deploy regex is OR'd in.
_cors_origin_regex = build_cors_origin_regex(os.environ.get("CORS_ALLOWED_ORIGIN_REGEX", ""))

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", *_cors_extra_origins],
    allow_origin_regex=_cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Local cache of textbook figures (so rendering does not depend on the external textbook
# CDN). Served at /static/figures/<filename>; the frontend rewrites remote figure URLs to
# this mount, falling back to the original URL if a local copy is missing.
_STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
app.mount("/static", StaticFiles(directory=str(_STATIC_DIR)), name="static")

app.include_router(auth_router)
app.include_router(assessments_router)
app.include_router(artefacts_router)
app.include_router(artefact_revision_router)
app.include_router(curriculum_router)
app.include_router(evaluation_router)
app.include_router(events_router)
app.include_router(expert_content_router)
# Before experiments_router so /experiments/investigations isn't captured by
# /experiments/{experiment_id}.
app.include_router(investigation_router)
app.include_router(experiments_router)
app.include_router(learners_router)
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
