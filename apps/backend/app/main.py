"""Main FastAPI application."""
from dotenv import load_dotenv

load_dotenv(override=True)

# Disable background logging/telemetry to prevent Uvicorn hang on shutdown
import logging  # noqa: E402
import os  # noqa: E402

import dspy  # noqa: E402
import mlflow  # noqa: E402

os.environ["LITELLM_TELEMETRY"] = "False"
import litellm  # noqa: E402

litellm.telemetry = False
litellm.success_callback = []
litellm.failure_callback = []

from contextlib import asynccontextmanager  # noqa: E402

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.assessments.routes import router as assessments_router  # noqa: E402
from app.domains.compiler.routes import router as compiler_router  # noqa: E402
from app.domains.curriculum.routes import router as curriculum_router  # noqa: E402
from app.domains.evaluation.routes import router as evaluation_router  # noqa: E402
from app.domains.events.routes import router as events_router  # noqa: E402
from app.domains.lesson_generator.services.generator import (  # noqa: E402
    LessonPlanStatusLoggingCallback,
    _env_flag,
)
from app.domains.personalization.routes import router as personalization_router  # noqa: E402
from app.domains.personalization.services.seeder import SyntheticDataSeeder  # noqa: E402
from app.domains.plans.routes import router as plans_router  # noqa: E402
from app.domains.students.routes import router as students_router  # noqa: E402
from app.domains.teachers.routes import router as teachers_router  # noqa: E402
from app.domains.tutor.routes import router as tutor_router  # noqa: E402

lesson_plan_callbacks = list(getattr(dspy.settings, "callbacks", []) or [])
if _env_flag("LESSON_PLAN_DSPY_STATUS", default=True) and not any(
    isinstance(callback, LessonPlanStatusLoggingCallback)
    for callback in lesson_plan_callbacks
):
    lesson_plan_callbacks.append(
        LessonPlanStatusLoggingCallback(
            logger=logging.getLogger(
                "app.domains.lesson_generator.services.generator"
            )
        )
    )

dspy.configure(
    lm=dspy.LM(model=os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")),
    callbacks=lesson_plan_callbacks,
)

if _env_flag("LESSON_PLAN_RLM_VERBOSE", default=True):
    logging.getLogger("dspy.predict.rlm").setLevel(logging.INFO)

mlflow.set_tracking_uri("http://127.0.0.1:5000")
# Create a unique name for your experiment.
mlflow.autolog()
mlflow.set_experiment("DSPy")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Seed data using async session
    async with AsyncSessionLocal() as db:
        seeder = SyntheticDataSeeder(db)
        await seeder.seed()
    yield
    # Shutdown logic if any


app = FastAPI(title="Backend API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_origin_regex=r"http://localhost:\\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(assessments_router)
app.include_router(curriculum_router)
app.include_router(compiler_router)
app.include_router(evaluation_router)
app.include_router(events_router)
app.include_router(personalization_router)
app.include_router(plans_router)
app.include_router(students_router)
app.include_router(teachers_router)
app.include_router(tutor_router)


@app.get("/")
async def root():
    return {"message": "Backend API is running"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
