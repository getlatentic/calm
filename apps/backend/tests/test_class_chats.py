import uuid
from datetime import datetime

import pytest
from sqlalchemy import text

from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.application.class_chats import ClassChat, class_chats
from app.domains.teaching.infrastructure.class_chat_repository import SqlAlchemyClassChats
from app.domains.teaching.models import LessonPeriod, SchemeOfWork, TeacherWorkspace
from app.infra.jobs.models import Job, JobState


def _at(hour: int) -> datetime:
    return datetime(2026, 11, 21, hour)


def _thread(kind: str, subject: str) -> RevisionThread:
    return RevisionThread(
        id=uuid.uuid4(),
        revision_thread_id=f"RT-{uuid.uuid4().hex[:12]}",
        artefact_type=kind,
        subject_id=subject,
    )


async def _seed(db) -> tuple[uuid.UUID, uuid.UUID, uuid.UUID]:  # type: ignore[no-untyped-def]
    """A class with a lesson talked about twice, one only asked for, and one quiet; ids."""
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    offering, workspace, other = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    week, talked, asked, quiet = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    elsewhere = uuid.uuid4()
    plan_thread, deck_thread, stray_thread = (
        _thread("lesson_plan", "P-TALKED"),
        _thread("slide_deck", "A-DECK"),
        _thread("lesson_plan", "P-ELSEWHERE"),
    )
    lesson_thread = _thread("lesson", talked.hex)
    db.add_all(
        [
            TermClassSubject(
                id=offering, course_id=uuid.uuid4(), class_id=uuid.uuid4(), term="1st", year="y"
            ),
            TeacherWorkspace(id=workspace, term_class_subject_id=offering, teacher_id=uuid.uuid4()),
            TeacherWorkspace(id=other, term_class_subject_id=uuid.uuid4(), teacher_id=uuid.uuid4()),
            SchemeOfWork(id=week, term_class_subject_id=offering, week_number=3, title="Fractions"),
            LessonPeriod(
                id=talked, scheme_of_work_id=week, period_number=1, title="Adding fractions"
            ),
            LessonPeriod(id=asked, scheme_of_work_id=week, period_number=2),
            LessonPeriod(id=quiet, scheme_of_work_id=week, period_number=3),
            LessonPeriod(id=elsewhere, scheme_of_work_id=uuid.uuid4(), period_number=1),
            LessonPlan(
                plan_id="P-TALKED", lesson_period_id=talked, title="T",
                subject="Mathematics", track="General", grade="JSS1",
            ),
            LessonPlan(
                plan_id="P-ELSEWHERE", lesson_period_id=elsewhere, title="E",
                subject="Mathematics", track="General", grade="JSS1",
            ),
            PlanVersion(
                version_id="V-TALKED", plan_id="P-TALKED", source_type="generated",
                session_plan={}, status=PlanVersionStatus.APPROVED,
            ),
            Artefact(
                artefact_id="A-DECK", artefact_type="slide-deck", scope="class_level",
                plan_version_id="V-TALKED", manifest={},
            ),
            plan_thread,
            deck_thread,
            stray_thread,
            lesson_thread,
            Job(
                job_id=f"J-{uuid.uuid4().hex[:12]}", kind="lesson_plans.generate", args=[],
                subject=f"lesson:{asked}", state=JobState.CANCELLED, attempts=1, created_at=_at(9),
            ),
            Job(
                job_id=f"J-{uuid.uuid4().hex[:12]}", kind="lesson_plans.generate", args=[],
                subject=f"lesson:{talked}", state=JobState.SUCCEEDED, attempts=1, created_at=_at(8),
            ),
        ]
    )  # fmt: skip
    await db.flush()
    db.add_all(
        [
            ChatEvent(
                thread_db_id=plan_thread.id, kind="user_message", data={}, created_at=_at(10)
            ),
            ChatEvent(
                thread_db_id=deck_thread.id, kind="user_message", data={}, created_at=_at(11)
            ),
            ChatEvent(
                thread_db_id=stray_thread.id, kind="user_message", data={}, created_at=_at(12)
            ),
            ChatEvent(
                thread_db_id=lesson_thread.id, kind="user_message", data={}, created_at=_at(13)
            ),
        ]
    )
    await db.flush()
    return workspace, talked, asked


@pytest.mark.asyncio
async def test_the_class_chats_are_its_lessons_talked_about_the_latest_first(db) -> None:  # type: ignore[no-untyped-def]
    workspace, talked, asked = await _seed(db)

    chats = await class_chats(SqlAlchemyClassChats(db), workspace, limit=10)

    assert chats == [
        ClassChat(talked, "Adding fractions", 3, ("lesson", "slide_deck", "lesson_plan"), _at(13)),
        ClassChat(asked, "Fractions", 3, ("lesson_plan",), _at(9)),
    ]


@pytest.mark.asyncio
async def test_a_class_with_no_lessons_has_no_chats(db) -> None:  # type: ignore[no-untyped-def]
    assert await class_chats(SqlAlchemyClassChats(db), uuid.uuid4(), limit=10) == []
