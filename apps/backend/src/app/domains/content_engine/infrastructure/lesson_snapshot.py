"""A lesson as its chat's agent is told it: what it is, and the materials it has now."""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from calm.json_types import JsonObject
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import LessonPlan
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    get_plan_row,
    latest_approved_version_id,
)
from app.domains.content.application.records import ContentRecord, ContentRecords
from app.domains.curriculum.models.curriculum import CurriculumSubtopic
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork


def material(record: ContentRecord) -> JsonObject:
    """One material as the agent reads it: its id, type, and the versions that matter."""
    approved = record.approved_version
    if approved is None and record.review_status == "approved":
        approved = record.version
    return {
        "content_id": record.content_id,
        "type": record.type,
        "approved_version": approved,
        "newest_version": record.version,
    }


async def _topic(db: AsyncSession, period: uuid.UUID) -> JsonObject | None:
    row = (
        await db.execute(
            select(SchemeOfWork.week_number, LessonPeriod.period_number, CurriculumSubtopic.title)
            .select_from(LessonPeriod)
            .join(SchemeOfWork, SchemeOfWork.id == LessonPeriod.scheme_of_work_id)
            .outerjoin(
                CurriculumSubtopic, CurriculumSubtopic.subtopic_id == LessonPeriod.subtopic_id
            )
            .where(LessonPeriod.id == period)
        )
    ).first()
    if row is None:
        return None
    week, number, topic = row
    return {"week": week, "period": number, "topic": topic}


@dataclass(frozen=True)
class LessonSnapshot:
    """A lesson as its chat's agent is told it."""

    #: What the lesson is, and its current plan.
    facts: JsonObject
    plan_id: str | None
    #: The class-level materials made from the plan, each with the versions that matter.
    materials: list[JsonObject]

    def as_json(self) -> JsonObject:
        return {**self.facts, "materials": list(self.materials)}

    def newest_version(self, content_id: str) -> int | None:
        """The newest version of one of the lesson's materials; none when it is not one."""
        for item in self.materials:
            if item["content_id"] == content_id:
                newest = item["newest_version"]
                return newest if isinstance(newest, int) else None
        return None


async def plan_id_of_lesson(db: AsyncSession, period: uuid.UUID) -> str | None:
    """The lesson's plan; none until it has one."""
    plan_id: str | None = await db.scalar(
        select(LessonPlan.plan_id).where(LessonPlan.lesson_period_id == period)
    )
    return plan_id


async def lesson_snapshot(
    db: AsyncSession, records: ContentRecords, lesson_id: str
) -> LessonSnapshot | None:
    """The lesson, its current plan and its class-level materials; none when there is no lesson."""
    try:
        period = uuid.UUID(lesson_id)
    except ValueError:
        return None
    topic = await _topic(db, period)
    if topic is None:
        return None
    plan_id = await plan_id_of_lesson(db, period)
    facts: JsonObject = {"lesson_id": lesson_id, **topic, "plan_id": plan_id}
    version_id, approved = await _plan_version(db, period, plan_id)
    if version_id is None:
        return LessonSnapshot({**facts, "plan_version_id": None}, plan_id, [])
    found = await records.find(
        db, plan_version_id=version_id, type=None, level=None, student_id=None
    )
    facts = {**facts, "plan_version_id": version_id, "plan_approved": approved}
    return LessonSnapshot(facts, plan_id, [material(r) for r in found if r.student_id is None])


async def _plan_version(
    db: AsyncSession, period: uuid.UUID, plan_id: str | None
) -> tuple[str | None, bool]:
    """The plan version materials are made from, and whether it is approved.

    It is the approved one, which drafts are made from, else the draft of the plan.
    """
    approved = await latest_approved_version_id(db, period)
    if approved is not None:
        return approved, True
    row = await get_plan_row(db, plan_or_version_id=plan_id) if plan_id else None
    return (row[0].version_id, False) if row is not None else (None, False)
