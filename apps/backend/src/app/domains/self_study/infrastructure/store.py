"""Self-study rows on one database session: guests, their sessions, and what they asked."""

from __future__ import annotations

import uuid
from datetime import datetime

from calm.json_types import JsonObject
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.assessments.models.study_classwork import StudyClassworkQuestion
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.self_study.application.types import (
    ClassTestItem,
    OfferedLesson,
    OpenQuestion,
    OverviewRow,
    SessionRecord,
    TutorReply,
)
from app.domains.self_study.domain.rules import SessionStatus, overall_band
from app.domains.self_study.infrastructure.lessons import (
    PublishedLessons,
    class_test_item,
    open_question,
)
from app.domains.self_study.models import SelfStudyGuest, SelfStudyQuestion, SelfStudySession
from app.infra.jobs.kinds import WRITE_SELF_STUDY_NOTE
from app.infra.jobs.queue import JobQueue


def _title(session_plan: dict | None) -> str:
    for key in ("subtopic", "topic"):
        value = (session_plan or {}).get(key)
        if isinstance(value, str) and value:
            return value
    return "Lesson"


def _record(row: SelfStudySession, title: str) -> SessionRecord:
    return SessionRecord(
        session_id=row.session_id,
        guest_id=row.guest_id,
        plan_version_id=row.plan_version_id,
        title=title,
        status=row.status,
        check_kind=row.check_kind,
        item_ids=list(row.item_ids or []),
        results=row.results,
        bands=row.bands,
        questions_correct=row.questions_correct,
        questions_total=row.questions_total,
        sections_total=row.sections_total,
        steps=list(row.steps or []),
        manifest=row.manifest,
        sections_read=row.sections_read or 0,
        failure=row.failure,
        created_at=row.created_at,
    )


class SqlAlchemySelfStudyStore:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db
        self._lessons = PublishedLessons(db)

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()

    # ---- guests ----

    async def guest_for_token(self, token_hash: str) -> str | None:
        found: str | None = await self._db.scalar(
            select(SelfStudyGuest.guest_id).where(SelfStudyGuest.token_hash == token_hash)
        )
        return found

    async def guests_from_address_since(self, address_hash: str, since: datetime) -> int:
        return int(
            await self._db.scalar(
                select(func.count())
                .select_from(SelfStudyGuest)
                .where(
                    SelfStudyGuest.address_hash == address_hash, SelfStudyGuest.created_at >= since
                )
            )
            or 0
        )

    def add_guest(
        self, *, guest_id: str, token_hash: str, address_hash: str, now: datetime
    ) -> None:
        self._db.add(
            SelfStudyGuest(
                guest_id=guest_id, token_hash=token_hash, address_hash=address_hash, created_at=now
            )
        )

    # ---- lessons ----

    async def offered_lessons(self) -> list[OfferedLesson]:
        return await self._lessons.offered_lessons()

    async def offered_lesson(self, plan_version_id: str) -> OfferedLesson | None:
        return await self._lessons.offered_lesson(plan_version_id)

    async def class_test_items(self, item_ids: list[str]) -> list[ClassTestItem]:
        wanted = [uuid.UUID(item_id) for item_id in item_ids]
        rows = (
            await self._db.execute(select(ExitTicketItem).where(ExitTicketItem.id.in_(wanted)))
        ).scalars()
        return [class_test_item(row, {}) for row in rows]

    async def open_questions(self, item_ids: list[str]) -> list[OpenQuestion]:
        wanted = [uuid.UUID(item_id) for item_id in item_ids]
        rows = (
            await self._db.execute(
                select(StudyClassworkQuestion).where(StudyClassworkQuestion.id.in_(wanted))
            )
        ).scalars()
        return [open_question(row, {}) for row in rows]

    # ---- sessions ----

    async def sessions_by_guest_since(self, guest_id: str, since: datetime) -> int:
        return int(
            await self._db.scalar(
                select(func.count())
                .select_from(SelfStudySession)
                .where(SelfStudySession.guest_id == guest_id, SelfStudySession.created_at >= since)
            )
            or 0
        )

    def add_session(self, record: SessionRecord) -> None:
        self._db.add(
            SelfStudySession(
                session_id=record.session_id,
                guest_id=record.guest_id,
                plan_version_id=record.plan_version_id,
                status=record.status,
                check_kind=record.check_kind,
                item_ids=record.item_ids,
                results=None,
                bands=None,
                steps=[],
                sections_read=0,
                created_at=record.created_at,
                updated_at=record.created_at,
            )
        )

    async def guest_session(self, guest_id: str, session_id: str) -> SessionRecord | None:
        row = (
            await self._db.execute(
                select(SelfStudySession, PlanVersion.session_plan)
                .join(PlanVersion, PlanVersion.version_id == SelfStudySession.plan_version_id)
                .where(
                    SelfStudySession.session_id == session_id, SelfStudySession.guest_id == guest_id
                )
                .execution_options(populate_existing=True)
            )
        ).first()
        return None if row is None else _record(row[0], _title(row[1]))

    async def guest_sessions(self, guest_id: str) -> list[SessionRecord]:
        rows = await self._db.execute(
            select(SelfStudySession, PlanVersion.session_plan)
            .join(PlanVersion, PlanVersion.version_id == SelfStudySession.plan_version_id)
            .where(SelfStudySession.guest_id == guest_id)
            .order_by(SelfStudySession.created_at.desc())
            .limit(50)
        )
        return [_record(session, _title(plan)) for session, plan in rows.all()]

    async def record_answers(
        self,
        *,
        session_id: str,
        results: JsonObject,
        bands: dict[str, str],
        correct: int,
        total: int,
        now: datetime,
    ) -> None:
        await self._update(
            session_id,
            status=SessionStatus.WRITING.value,
            results=results,
            bands=bands,
            questions_correct=correct,
            questions_total=total,
            updated_at=now,
        )

    def queue_note(self, session_id: str) -> None:
        JobQueue(self._db).add(WRITE_SELF_STUDY_NOTE, session_id, subject=session_id)

    async def record_reading(self, session_id: str, sections_read: int) -> None:
        await self._update(session_id, sections_read=sections_read)

    async def _update(self, session_id: str, **values: object) -> None:
        """Runs in the open transaction: it persists only when the use case commits."""
        await self._db.execute(
            update(SelfStudySession)
            .where(SelfStudySession.session_id == session_id)
            .values(**values)
        )

    # ---- questions ----

    async def questions_by_guest_since(self, guest_id: str, since: datetime) -> int:
        return int(
            await self._db.scalar(
                select(func.count())
                .select_from(SelfStudyQuestion)
                .join(SelfStudySession, SelfStudySession.session_id == SelfStudyQuestion.session_id)
                .where(SelfStudySession.guest_id == guest_id, SelfStudyQuestion.created_at >= since)
            )
            or 0
        )

    def add_question(
        self,
        *,
        question_id: str,
        session_id: str,
        step_id: str,
        question: str,
        reply: TutorReply,
        now: datetime,
    ) -> None:
        self._db.add(
            SelfStudyQuestion(
                question_id=question_id,
                session_id=session_id,
                step_id=step_id,
                question=question,
                answer=reply.answer,
                refused=reply.refused,
                created_at=now,
            )
        )

    # ---- teacher overview ----

    async def overview(self, limit: int) -> list[OverviewRow]:
        asked = (
            select(SelfStudyQuestion.session_id, func.count().label("asked"))
            .group_by(SelfStudyQuestion.session_id)
            .subquery()
        )
        rows = await self._db.execute(
            select(SelfStudySession, PlanVersion.session_plan, asked.c.asked)
            .join(PlanVersion, PlanVersion.version_id == SelfStudySession.plan_version_id)
            .outerjoin(asked, asked.c.session_id == SelfStudySession.session_id)
            .order_by(SelfStudySession.created_at.desc())
            .limit(limit)
        )
        return [
            OverviewRow(
                session_id=session.session_id,
                title=_title(plan),
                overall_band=overall_band(
                    session.questions_correct or 0, session.questions_total or 0
                )
                if session.questions_total
                else None,
                status=session.status,
                sections_read=session.sections_read or 0,
                sections_total=session.sections_total,
                questions_asked=int(count or 0),
                created_at=session.created_at,
            )
            for session, plan, count in rows.all()
        ]
