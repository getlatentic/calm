"""Main FastAPI application."""

from dotenv import load_dotenv

load_dotenv(override=True)

# Disable background logging/telemetry to prevent Uvicorn hang on shutdown
import logging  # noqa: E402
import os  # noqa: E402

import dspy  # noqa: E402
import mlflow  # noqa: E402

from app.config import (  # noqa: E402
    CONFIG,
    cors_allow_origin_regex,
    cors_allowed_origins,
)

os.environ["LITELLM_TELEMETRY"] = str(CONFIG.litellm_telemetry)
import litellm  # noqa: E402

setattr(litellm, "telemetry", CONFIG.litellm_telemetry)
setattr(litellm, "success_callback", [])
setattr(litellm, "failure_callback", [])

from contextlib import asynccontextmanager  # noqa: E402

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.db.bootstrap_schema import ensure_runtime_schema  # noqa: E402
from app.db.metadata import target_metadata  # noqa: F401,E402
from app.db.session import AsyncSessionLocal, engine  # noqa: E402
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
from app.domains.experiments.api.routes import router as experiments_router  # noqa: E402
from app.domains.learners.api.routes import router as learners_router  # noqa: E402
from app.domains.school.api.routes import router as school_router  # noqa: E402
from app.domains.teaching.api.routes import router as teaching_router  # noqa: E402
from app.domains.tutor.api.routes import router as tutor_router  # noqa: E402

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

dspy.configure(
    lm=dspy.LM(model=CONFIG.dspy_model),
    callbacks=lesson_plan_callbacks,
)

if CONFIG.lesson_plan.rlm_verbose:
    logging.getLogger("dspy.predict.rlm").setLevel(logging.INFO)

# MLflow tracking is opt-in (CONFIG.mlflow.enabled / env MLFLOW_ENABLED). Guarded
# so the app and the test suite start without a running MLflow server on :5000;
# enable it for an experiment session where the server is up.
if CONFIG.mlflow.enabled:
    mlflow.set_tracking_uri(CONFIG.mlflow.tracking_uri)
    mlflow.autolog()
    mlflow.set_experiment(CONFIG.mlflow.experiment_name)


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with AsyncSessionLocal() as db:
        await ensure_runtime_schema(engine=engine, session=db)
    yield
    # Shutdown logic if any


app = FastAPI(title="Backend API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_allowed_origins(),
    allow_origin_regex=cors_allow_origin_regex(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(assessments_router)
app.include_router(artefacts_router)
app.include_router(curriculum_router)
app.include_router(evaluation_router)
app.include_router(events_router)
app.include_router(experiments_router)
app.include_router(learners_router)
app.include_router(school_router)
app.include_router(teaching_router)
app.include_router(tutor_router)


@app.get("/")
async def root():
    return {"message": "Backend API is running"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
