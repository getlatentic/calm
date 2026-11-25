"""The published lessons that can be studied, read from plans, class notes and class tests."""

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.assessments.models.study_classwork import StudyClassworkQuestion
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.self_study.application.types import (
    ClassTestItem,
    OfferedLesson,
    OpenQuestion,
    Topic,
)
from app.domains.self_study.infrastructure.study_base import study_class_notes


def _text(plan: dict, key: str) -> str | None:
    value = plan.get(key)
    return value if isinstance(value, str) and value else None


def _objective_order(plan: dict) -> dict[str, int]:
    objectives = plan.get("lesson_plan_objectives")
    order: dict[str, int] = {}
    for index, objective in enumerate(objectives if isinstance(objectives, list) else []):
        if isinstance(objective, dict) and isinstance(objective.get("lesson_objective_id"), str):
            ranked = objective.get("objective_order")
            order[objective["lesson_objective_id"]] = ranked if isinstance(ranked, int) else index
    return order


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
        quick_check_length=0,
    )


def class_test_item(row: ExitTicketItem, order: dict[str, int]) -> ClassTestItem:
    objective = row.lesson_objective_id or ""
    return ClassTestItem(
        item_id=str(row.id),
        objective_id=objective,
        objective_order=order.get(objective, len(order)),
        stem=row.stem,
        options={str(key): str(value) for key, value in (row.options or {}).items()},
        correct_option=row.correct_option,
        option_misconceptions={
            str(key): str(value) for key, value in (row.option_misconceptions or {}).items()
        },
    )


def open_question(row: StudyClassworkQuestion, order: dict[str, int]) -> OpenQuestion:
    return OpenQuestion(
        item_id=str(row.id),
        objective_id=row.lesson_objective_id,
        objective_order=order.get(row.lesson_objective_id, len(order)),
        text=row.text,
        answer=row.answer or "",
    )


class PublishedLessons:
    """Lessons of the published study with an approved plan and the study's approved class note."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def offered_lessons(self) -> list[OfferedLesson]:
        return await self._lessons(list(await study_class_notes(self._db)))

    async def offered_lesson(self, plan_version_id: str) -> OfferedLesson | None:
        if plan_version_id not in await study_class_notes(self._db):
            return None
        found = await self._lessons([plan_version_id])
        return found[0] if found else None

    async def _lessons(self, plan_version_ids: Sequence[str]) -> list[OfferedLesson]:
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
        items = await self._items(plan_version_ids)
        open_questions = await self._open_questions(plan_version_ids)
        lessons = []
        for version in versions:
            plan = version.session_plan if isinstance(version.session_plan, dict) else {}
            order = _objective_order(plan)
            lessons.append(
                OfferedLesson(
                    topic=_topic(version),
                    items=[
                        class_test_item(row, order) for row in items.get(version.version_id, [])
                    ],
                    open_questions=[
                        open_question(row, order)
                        for row in open_questions.get(version.version_id, [])
                        if row.answer
                    ],
                )
            )
        return sorted(lessons, key=lambda lesson: (lesson.topic.term or "", lesson.topic.week or 0))

    async def _items(self, plan_version_ids: Sequence[str]) -> dict[str, list[ExitTicketItem]]:
        rows = (
            await self._db.execute(
                select(ExitTicketItem)
                .where(ExitTicketItem.plan_version_id.in_(plan_version_ids))
                .order_by(ExitTicketItem.created_at, ExitTicketItem.id)
            )
        ).scalars()
        by_plan: dict[str, list[ExitTicketItem]] = {}
        for row in rows:
            by_plan.setdefault(row.plan_version_id, []).append(row)
        return by_plan

    async def _open_questions(
        self, plan_version_ids: Sequence[str]
    ) -> dict[str, list[StudyClassworkQuestion]]:
        rows = (
            await self._db.execute(
                select(StudyClassworkQuestion)
                .where(StudyClassworkQuestion.plan_version_id.in_(plan_version_ids))
                .order_by(StudyClassworkQuestion.question_n, StudyClassworkQuestion.id)
            )
        ).scalars()
        by_plan: dict[str, list[StudyClassworkQuestion]] = {}
        for row in rows:
            by_plan.setdefault(row.plan_version_id, []).append(row)
        return by_plan
