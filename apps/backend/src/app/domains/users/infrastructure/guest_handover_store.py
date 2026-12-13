"""The rows a guest's handover to their Google account changes."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import LessonPlan
from app.domains.content.infrastructure.models import WorkspacePluginRecord
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.domain.school_kind import SchoolKind
from app.domains.school.models.membership import SchoolMember
from app.domains.school.models.structure import School
from app.domains.teaching.models.workspace import TeacherWorkspace
from app.domains.users.application.new_teacher import NewTeacher
from app.domains.users.models import GuestTeacher, SignInHandoff, SignInSession, User

_PERSONAL: SchoolKind = "personal"


class SqlAlchemyGuestHandover:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def set_claim(self, guest_id: uuid.UUID, claim_hash: str, expires_at: datetime) -> bool:
        connection = await self._db.connection()
        claimed = await connection.execute(
            update(GuestTeacher)
            .where(GuestTeacher.user_id == guest_id)
            .values(claim_hash=claim_hash, claim_expires_at=expires_at)
        )
        return bool(claimed.rowcount)

    async def take_claim(self, claim_hash: str, now: datetime) -> uuid.UUID | None:
        guest_id = await self._db.scalar(
            select(GuestTeacher.user_id)
            .where(GuestTeacher.claim_hash == claim_hash, GuestTeacher.claim_expires_at > now)
            .with_for_update()
        )
        if guest_id is not None:
            await self._db.execute(
                update(GuestTeacher)
                .where(GuestTeacher.user_id == guest_id)
                .values(claim_hash=None, claim_expires_at=None)
            )
        return guest_id

    async def become(self, guest_id: uuid.UUID, identity: NewTeacher) -> None:
        await self._name_workspaces(guest_id, f"{identity.name}'s classes")
        await self._db.execute(
            update(User)
            .where(User.id == guest_id)
            .values(auth_id=identity.auth_id, email=identity.email, full_name=identity.full_name)
        )
        await self._db.execute(delete(GuestTeacher).where(GuestTeacher.user_id == guest_id))
        await self._end_sessions(guest_id)

    async def move_work(self, guest_id: uuid.UUID, to: uuid.UUID, name: str) -> None:
        # Told apart from the workspace the account already owns, which has the plain name.
        await self._name_workspaces(guest_id, f"{name}'s guest classes")
        await self._db.execute(
            update(SchoolMember).where(SchoolMember.user_id == guest_id).values(user_id=to)
        )
        await self._db.execute(
            update(TeacherWorkspace)
            .where(TeacherWorkspace.teacher_id == guest_id)
            .values(teacher_id=to)
        )
        await self._db.execute(
            update(LessonPlan)
            .where(LessonPlan.created_by == str(guest_id))
            .values(created_by=str(to))
        )
        await self._db.execute(
            update(WorkspacePluginRecord)
            .where(WorkspacePluginRecord.added_by == guest_id)
            .values(added_by=to)
        )

    async def remove(self, guest_id: uuid.UUID) -> None:
        await self._end_sessions(guest_id)
        await self._db.execute(delete(GuestTeacher).where(GuestTeacher.user_id == guest_id))
        await self._db.execute(delete(User).where(User.id == guest_id))

    async def _name_workspaces(self, guest_id: uuid.UUID, name: str) -> None:
        """The guest's own workspace, named for "Guest teacher", takes a name for the person."""
        owned = select(SchoolMember.school_id).where(
            SchoolMember.user_id == guest_id, SchoolMember.role == WorkspaceRole.OWNER
        )
        await self._db.execute(
            update(School)
            .where(School.id.in_(owned), School.kind == _PERSONAL)
            .values(name=name[:128])
        )

    async def _end_sessions(self, guest_id: uuid.UUID) -> None:
        await self._db.execute(delete(SignInSession).where(SignInSession.user_id == guest_id))
        await self._db.execute(delete(SignInHandoff).where(SignInHandoff.user_id == guest_id))
