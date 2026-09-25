"""The HTTP application: its routes, the frontend's origins, static files, and error mapping."""

from __future__ import annotations

import os
from pathlib import Path

# The whole ORM model graph loads here, before any router imports a domain: loading the
# experiments and artefacts packages in the other order trips a circular import between them.
import app.db.metadata  # noqa: F401  # isort: skip

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.cors import build_cors_origin_regex
from app.dspy_setup import configure_dspy
from app.lifespan import lifespan
from app.router import api_router
from app.shared.concluded import ConcludedLessonError

#: Local copies of the textbook's figures, served from here. The frontend points each figure
#: at its copy under /static/figures/, and at the original URL for the rest.
_STATIC_DIR = Path(__file__).resolve().parents[1] / "static"


def create_app() -> FastAPI:
    configure_dspy()
    app = FastAPI(title="Backend API", version="0.1.0", lifespan=lifespan)
    _allow_the_frontend(app)
    app.mount("/static", StaticFiles(directory=str(_STATIC_DIR)), name="static")
    app.add_exception_handler(ConcludedLessonError, _concluded_lesson)
    app.include_router(api_router)
    return app


def _allow_the_frontend(app: FastAPI) -> None:
    """Let the deployed frontend, a separate origin, call the API.

    CORS_ALLOWED_ORIGINS is the deploy's comma- or space-separated list of origin patterns
    (exact origins or ``*`` wildcards, see ``app/cors.py``); localhost on any port is always
    allowed for development.
    """
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=build_cors_origin_regex(os.environ.get("CORS_ALLOWED_ORIGINS", "")),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


async def _concluded_lesson(_request: Request, exc: Exception) -> JSONResponse:
    """A write that reached a concluded study's record: 409, and the record stays as it was."""
    assert isinstance(exc, ConcludedLessonError)  # the only class this handler is registered for
    return JSONResponse(status_code=409, content={"detail": exc.detail})
