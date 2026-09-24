"""One generator per content type, each over the service that already generates it."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.lesson_note_draft.application.service import LessonNoteDraftError
from app.domains.artefacts.lesson_note_draft.infrastructure.wiring import (
    build_lesson_note_draft_service,
)
from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (
    StudentPackGenerationError,
)
from app.domains.artefacts.types.post_class_review_pack.domain.pipeline import (
    CURRENT_PIPELINE,
    ReviewPackPipeline,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (
    build_student_pack_service,
)
from app.domains.assessments.application.service import (
    AssessmentApplicationError,
    AssessmentApplicationService,
)
from app.domains.assessments.infrastructure.wiring import build_diagnostic_service
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.types import ContentType, Level
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords


def _class_level_only(level: Level, type: ContentType) -> None:
    if level is not Level.CLASS:
        raise ContentError(422, f"{type.value}_is_class_level_only")


class RevisionPackGenerator:
    """The class-level pack; each learner's pack is made from their submitted work."""

    async def generate(
        self, db: AsyncSession, *, plan_version_id: str, level: Level, pipeline: str | None
    ) -> str:
        if level is not Level.CLASS:
            raise ContentError(422, "learner_packs_are_made_from_a_learners_submitted_work")
        try:
            version = ReviewPackPipeline(pipeline) if pipeline else CURRENT_PIPELINE
        except ValueError as error:
            raise ContentError(422, f"unknown_pipeline:{pipeline}") from error
        try:
            artefact = await build_student_pack_service(version).ensure_base_artefact(
                db=db, plan_version_id=plan_version_id
            )
        except StudentPackGenerationError as error:
            raise ContentError(404, str(error)) from error
        return artefact.artefact_id


class ClassTestGenerator:
    """Writes the questions for grading and the class test's record beside them."""

    async def generate(
        self, db: AsyncSession, *, plan_version_id: str, level: Level, pipeline: str | None
    ) -> str:
        _class_level_only(level, ContentType.CLASS_TEST)
        service = AssessmentApplicationService(diagnostic_service=build_diagnostic_service())
        try:
            await service.generate_diagnostic(db=db, plan_version_id=plan_version_id)
        except AssessmentApplicationError as error:
            raise ContentError(error.status_code, error.detail) from error
        records = await SqlAlchemyContentRecords().find(
            db,
            plan_version_id=plan_version_id,
            type=ContentType.CLASS_TEST,
            level=None,
            student_id=None,
        )
        return records[0].content_id


class LessonNoteDraftGenerator:
    async def generate(
        self, db: AsyncSession, *, plan_version_id: str, level: Level, pipeline: str | None
    ) -> str:
        _class_level_only(level, ContentType.LESSON_NOTE_DRAFT)
        try:
            draft = await build_lesson_note_draft_service().create(
                db=db, plan_version_id=plan_version_id
            )
        except LessonNoteDraftError as error:
            raise ContentError(error.status_code, error.detail) from error
        return draft.artefact_id
