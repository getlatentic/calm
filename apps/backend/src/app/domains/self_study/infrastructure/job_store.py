"""The note job's writes, each in its own short transaction so no model call holds one open."""

from __future__ import annotations

from calm.json_types import JsonObject
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.self_study.application.types import SessionRecord
from app.domains.self_study.domain.rules import SessionStatus
from app.domains.self_study.infrastructure.store import _record, _title
from app.domains.self_study.models import SelfStudySession
from app.shared.time import utc_now


class SqlAlchemyNoteJobStore:
    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions

    async def job_session(self, session_id: str) -> SessionRecord | None:
        async with self._sessions() as db:
            row = (
                await db.execute(
                    select(SelfStudySession, PlanVersion.session_plan)
                    .join(PlanVersion, PlanVersion.version_id == SelfStudySession.plan_version_id)
                    .where(SelfStudySession.session_id == session_id)
                )
            ).first()
            return None if row is None else _record(row[0], _title(row[1]))

    async def record_step(self, session_id: str, step: JsonObject, index: int, total: int) -> None:
        async with self._sessions() as db:
            row = await db.get(SelfStudySession, session_id, with_for_update=True)
            if row is None:
                return
            steps = list(row.steps or [])
            steps.append(step)
            row.steps = steps
            row.sections_total = total
            row.updated_at = utc_now()
            await db.commit()

    async def finish(self, session_id: str, manifest: JsonObject) -> None:
        await self._set(session_id, status=SessionStatus.READY.value, manifest=manifest)

    async def fail(self, session_id: str, reason: str) -> None:
        await self._set(session_id, status=SessionStatus.FAILED.value, failure=reason)

    async def _set(self, session_id: str, **values: object) -> None:
        async with self._sessions() as db:
            await db.execute(
                update(SelfStudySession)
                .where(SelfStudySession.session_id == session_id)
                .values(**values, updated_at=utc_now())
            )
            await db.commit()
