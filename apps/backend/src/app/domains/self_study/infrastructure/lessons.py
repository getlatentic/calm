"""The lessons a guest may study, and the class note each one opens with."""

from __future__ import annotations

from collections.abc import Sequence

from calm.json_types import JsonObject
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.artefacts.types.post_class_review_pack.infrastructure.lesson_pack import (
    the_lessons_class_pack,
)
from app.domains.experiments.infrastructure.published_study import SqlAlchemyPublishedStudy
from app.domains.self_study.application.types import Topic
from app.domains.self_study.infrastructure.study_base import study_class_note


def _text(plan: dict, key: str) -> str | None:
    value = plan.get(key)
    return value if isinstance(value, str) and value else None


def _topic(version: PlanVersion) -> Topic:
    plan = version.session_plan if isinstance(version.session_plan, dict) else {}
    week = plan.get("week")
    return Topic(
        plan_version_id=version.version_id,
        title=_text(plan, "subtopic") or _text(plan, "topic") or "Lesson",
        topic=_text(plan, "topic"),
        subject=_text(plan, "subject"),
        grade=_text(plan, "grade"),
        term=_text(plan, "term"),
        week=week if isinstance(week, int) else None,
    )


class PublishedLessons:
    """The published study's lessons with an approved plan."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def offered_lessons(self) -> list[Topic]:
        return await self._topics(
            await SqlAlchemyPublishedStudy(self._db).published_plan_version_ids()
        )

    async def offered_lesson(self, plan_version_id: str) -> Topic | None:
        if not await SqlAlchemyPublishedStudy(self._db).lessons_are_published([plan_version_id]):
            return None
        found = await self._topics([plan_version_id])
        return found[0] if found else None

    async def class_note(self, plan_version_id: str) -> JsonObject | None:
        """The study's approved note for the lesson, else the class note the lesson already has."""
        note = await study_class_note(self._db, plan_version_id)
        if note is None:
            note = await the_lessons_class_pack(self._db, plan_version_id)
        return None if note is None else dict(note.manifest or {})

    async def _topics(self, plan_version_ids: Sequence[str]) -> list[Topic]:
        if not plan_version_ids:
            return []
        versions = (
            await self._db.execute(
                select(PlanVersion).where(
                    PlanVersion.version_id.in_(plan_version_ids),
                    PlanVersion.status == PlanVersionStatus.APPROVED,
                )
            )
        ).scalars()
        topics = [_topic(version) for version in versions]
        return sorted(topics, key=lambda topic: (topic.term or "", topic.week or 0))
