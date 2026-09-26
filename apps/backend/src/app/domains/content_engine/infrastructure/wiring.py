"""Composition root for drafting content, whatever its type."""

from __future__ import annotations

from app.domains.content.domain.types import BuiltIn
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content_engine.application.content_destination import ContentDestination
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.application.plan_destination import PlanDestination
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.drawings import TexDrawings
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons
from app.domains.content_engine.infrastructure.planning import LessonPlanning


def build_drafting_service() -> DraftingService:
    content, planning = SqlAlchemyEngineContent(), LessonPlanning()
    return DraftingService(
        catalogue=build_content_catalogue(),
        drafts=SqlAlchemyDrafts(),
        lessons=SqlAlchemyLessons(),
        planning=planning,
        content=content,
        destinations={BuiltIn.LESSON_PLAN.value: PlanDestination(planning)},
        engine_destination=ContentDestination(content),
        drawings=TexDrawings(),
    )
