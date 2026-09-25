"""Composition root for drafting."""

from __future__ import annotations

from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons


def build_drafting_service() -> DraftingService:
    return DraftingService(
        catalogue=build_content_catalogue(),
        drafts=SqlAlchemyDrafts(),
        lessons=SqlAlchemyLessons(),
        content=SqlAlchemyEngineContent(),
    )
