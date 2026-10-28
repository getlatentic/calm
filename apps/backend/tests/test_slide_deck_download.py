"""The slide deck is downloaded as a PowerPoint file, by whoever may read it."""

from __future__ import annotations

import io
import uuid

import pytest
from fastapi import HTTPException
from pptx import Presentation
from sqlalchemy.ext.asyncio import AsyncSession

import app.domains.content.api.routes as content_routes
from app.domains.content.api.slide_deck_routes import PPTX, download_slide_deck
from app.domains.content_engine.infrastructure.engine import Request
from app.shared.auth import Actor
from tests.content_engine_support import PLAN, ScriptedWriter, engine_over
from tests.test_slide_deck_plugin import SLIDE, _installed

TEACHER = Actor(role="teacher", auth_id="code|t", teacher_id=uuid.UUID(int=1))
RESEARCHER = Actor(role="research_manager", auth_id="code|r", teacher_id=uuid.UUID(int=2))


async def _a_deck(db: AsyncSession) -> str:
    await _installed(db)
    deck = {"slides": [SLIDE]}
    built = await engine_over(db, ScriptedWriter({"s1": [deck], "s2": [deck]})).build(
        Request(type="slide-deck", plan_version_id=PLAN)
    )
    return built.saved_as


@pytest.mark.asyncio
async def test_a_researcher_downloads_the_deck_as_a_powerpoint_file(db: AsyncSession) -> None:
    content_id = await _a_deck(db)

    response = await download_slide_deck(content_id, RESEARCHER, db)

    assert response.media_type == PPTX
    assert response.headers["content-disposition"] == f'attachment; filename="{content_id}.pptx"'
    slides = list(Presentation(io.BytesIO(response.body)).slides)
    assert [slide.shapes.title.text for slide in slides] == [
        "Adding fractions",
        *[SLIDE["title"]] * 2,
    ]
    assert slides[0].placeholders[1].text_frame.text == "Mathematics · JSS1 · Fractions"
    assert slides[1].placeholders[1].text_frame.text.splitlines() == [
        "(1)/(4) + (2)/(4)",
        "Add the tops, keep the bottom",
    ]


@pytest.mark.asyncio
async def test_a_teacher_of_another_class_is_refused_the_deck(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    content_id = await _a_deck(db)

    async def not_theirs(*_args: object, **_kwargs: object) -> bool:
        return False

    monkeypatch.setattr(content_routes, "teacher_owns_plan_version", not_theirs)

    with pytest.raises(HTTPException) as refused:
        await download_slide_deck(content_id, TEACHER, db)

    assert (refused.value.status_code, refused.value.detail) == (403, "not_your_class")
