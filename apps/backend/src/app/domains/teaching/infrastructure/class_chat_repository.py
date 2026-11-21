"""Where a class's chats are read from: plan drafts asked for, and the content chats' messages."""

from __future__ import annotations

import uuid
from collections.abc import Collection

from sqlalchemy import func, select, union_all
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.artefacts.types.lesson_plan.jobs import drafting_subject
from app.domains.curriculum.models.curriculum import CurriculumSubtopic
from app.domains.teaching.application.class_chats import LessonName
from app.domains.teaching.domain.class_chats import ChatActivity
from app.domains.teaching.models import LessonPeriod, SchemeOfWork, TeacherWorkspace
from app.infra.jobs.kinds import GENERATE_LESSON_PLAN
from app.infra.jobs.models import Job

#: What a draft of a lesson's plan is about, as the plan's own chat names it.
PLAN_KIND = "lesson_plan"
#: What a chat about the whole lesson is about: the lesson itself, as its thread type names it.
LESSON_KIND = "lesson"


class SqlAlchemyClassChats:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def lessons(self, workspace_id: uuid.UUID) -> dict[uuid.UUID, LessonName]:
        """Each lesson named as the scheme of work names it: its subtopic, else its own title."""
        rows = await self._db.execute(
            select(
                LessonPeriod.id,
                func.coalesce(CurriculumSubtopic.title, LessonPeriod.title, SchemeOfWork.title),
                SchemeOfWork.week_number,
            )
            .join(SchemeOfWork, SchemeOfWork.id == LessonPeriod.scheme_of_work_id)
            .outerjoin(
                CurriculumSubtopic, CurriculumSubtopic.subtopic_id == LessonPeriod.subtopic_id
            )
            .join(
                TeacherWorkspace,
                TeacherWorkspace.term_class_subject_id == SchemeOfWork.term_class_subject_id,
            )
            .where(TeacherWorkspace.id == workspace_id)
        )
        return {lesson: LessonName(title, week) for lesson, title, week in rows.all()}

    async def activity(self, lessons: Collection[uuid.UUID]) -> list[ChatActivity]:
        return [
            *await self._drafts(lessons),
            *await self._messages(lessons),
            *await self._lesson_chats(lessons),
        ]

    async def _lesson_chats(self, lessons: Collection[uuid.UUID]) -> list[ChatActivity]:
        """The chats about a whole lesson: a thread of the lesson, named by the lesson's key."""
        by_key = {lesson.hex: lesson for lesson in lessons}
        rows = await self._db.execute(
            select(RevisionThread.subject_id, func.max(ChatEvent.created_at))
            .join(ChatEvent, ChatEvent.thread_db_id == RevisionThread.id)
            .where(
                RevisionThread.artefact_type == LESSON_KIND, RevisionThread.subject_id.in_(by_key)
            )
            .group_by(RevisionThread.subject_id)
        )
        return [ChatActivity(by_key[key], LESSON_KIND, at) for key, at in rows.all()]

    async def _drafts(self, lessons: Collection[uuid.UUID]) -> list[ChatActivity]:
        by_subject = {drafting_subject(str(lesson)): lesson for lesson in lessons}
        rows = await self._db.execute(
            select(Job.subject, func.max(Job.created_at))
            .where(Job.kind == GENERATE_LESSON_PLAN, Job.subject.in_(by_subject))
            .group_by(Job.subject)
        )
        return [
            ChatActivity(by_subject[subject], PLAN_KIND, at)
            for subject, at in rows.all()
            if subject is not None
        ]

    async def _messages(self, lessons: Collection[uuid.UUID]) -> list[ChatActivity]:
        """A chat is keyed by its plan, a plan version or a material, as its kind decides."""
        of_lesson = LessonPlan.lesson_period_id.in_(lessons)
        subjects = union_all(
            select(
                LessonPlan.plan_id.label("subject"), LessonPlan.lesson_period_id.label("lesson")
            ).where(of_lesson),
            select(PlanVersion.version_id, LessonPlan.lesson_period_id)
            .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
            .where(of_lesson),
            select(Artefact.artefact_id, LessonPlan.lesson_period_id)
            .join(PlanVersion, PlanVersion.version_id == Artefact.plan_version_id)
            .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
            .where(of_lesson),
        ).subquery()
        rows = await self._db.execute(
            select(subjects.c.lesson, RevisionThread.artefact_type, func.max(ChatEvent.created_at))
            .join(RevisionThread, RevisionThread.subject_id == subjects.c.subject)
            .join(ChatEvent, ChatEvent.thread_db_id == RevisionThread.id)
            .group_by(subjects.c.lesson, RevisionThread.artefact_type)
        )
        return [ChatActivity(lesson, kind, at) for lesson, kind, at in rows.all()]
