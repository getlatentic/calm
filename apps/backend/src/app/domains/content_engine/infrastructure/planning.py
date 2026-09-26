"""The lesson-plan side of a plan import: the lesson, its checks, and saving a teacher's plan.

A plan written from a document is saved exactly as a teacher's own plan is, so it passes the
same checks and becomes a draft the teacher approves.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.application.errors import PlanValidationError
from app.domains.artefacts.types.lesson_plan.application.manual_check import check_manual_plan
from app.domains.artefacts.types.lesson_plan.application.payload_builder import (
    SessionContextPayloadBuilder,
)
from app.domains.artefacts.types.lesson_plan.deps import lesson_plan_service
from app.domains.artefacts.types.lesson_plan.drafting.deps import get_session_plan_validator
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    build_session_context,
)
from app.domains.content_engine.application.planning_ports import PlanLesson, PlanRefusedError
from app.shared.json_types import JsonObject

#: How a plan written from a teacher's document is recorded among plan versions.
DOCUMENT_IMPORT = "document_import"


class LessonPlanning:
    async def lesson(self, db: AsyncSession, session_id: str) -> PlanLesson | None:
        context = await build_session_context(db, session_id)
        if context is None:
            return None
        curriculum = SessionContextPayloadBuilder().build(context).curriculum_scope
        return PlanLesson(
            session_id=session_id,
            facts={
                "subject": context.subject,
                "grade": context.grade,
                "term": context.term,
                "week": context.week,
                "topic": context.topic,
                "subtopic": context.subtopic,
                "duration_minutes": context.duration_minutes,
            },
            curriculum_objectives=list(curriculum.curriculum_objectives),
        )

    async def issues(self, db: AsyncSession, session_id: str, content: JsonObject) -> JsonObject:
        context = await build_session_context(db, session_id)
        if context is None:
            return {"lesson": f"there is no lesson {session_id}"}
        return check_manual_plan(context, content, get_session_plan_validator()).issues

    async def save(
        self, db: AsyncSession, session_id: str, content: JsonObject, author: str | None
    ) -> str:
        try:
            saved = await lesson_plan_service(db).create_manual(
                session_id=session_id,
                session_plan_content=content,
                teacher_id=author,
                source_type=DOCUMENT_IMPORT,
            )
        except PlanValidationError as error:
            detail = error.detail
            issues: JsonObject = (
                {str(check): found for check, found in detail.items()}
                if isinstance(detail, dict)
                else {"plan": str(detail)}
            )
            raise PlanRefusedError(issues) from error
        return saved.version_id
