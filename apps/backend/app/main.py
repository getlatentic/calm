"""Main FastAPI application."""
from dotenv import load_dotenv

load_dotenv(override=True)

# Disable background logging/telemetry to prevent Uvicorn hang on shutdown
import os
os.environ["LITELLM_TELEMETRY"] = "False"
import litellm
litellm.telemetry = False
litellm.success_callback = []
litellm.failure_callback = []

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.domains.compiler.routes import router as compiler_router  # noqa: E402
from app.domains.curriculum.routes import router as curriculum_router  # noqa: E402
from app.domains.evaluation.routes import router as evaluation_router  # noqa: E402
from app.domains.events.routes import router as events_router  # noqa: E402
from app.domains.personalization.routes import router as personalization_router  # noqa: E402
from app.domains.plans.routes import router as plans_router  # noqa: E402
from app.domains.tutor.routes import router as tutor_router  # noqa: E402

from contextlib import asynccontextmanager

from app.db.session import AsyncSessionLocal
from app.domains.personalization.services.seeder import SyntheticDataSeeder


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

app.include_router(curriculum_router)
app.include_router(compiler_router)
app.include_router(evaluation_router)
app.include_router(events_router)
app.include_router(personalization_router)
app.include_router(plans_router)
app.include_router(tutor_router)


@app.get("/")
async def root():
    return {"message": "Backend API is running"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
