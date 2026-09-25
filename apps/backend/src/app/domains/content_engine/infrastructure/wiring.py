"""Composition root for drafting content and importing plans."""

from __future__ import annotations

from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.application.plan_importing import PlanImportService
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons
from app.domains.content_engine.infrastructure.plan_drafts import SqlAlchemyPlanDrafts
from app.domains.content_engine.infrastructure.planning import LessonPlanning


def build_drafting_service() -> DraftingService:
    return DraftingService(
        catalogue=build_content_catalogue(),
        drafts=SqlAlchemyDrafts(),
        lessons=SqlAlchemyLessons(),
        content=SqlAlchemyEngineContent(),
    )


def build_plan_import_service() -> PlanImportService:
    return PlanImportService(drafts=SqlAlchemyPlanDrafts(), planning=LessonPlanning())
