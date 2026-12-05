"""Workspace members and invitations in the database, through one session."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CursorResult, case, delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.domains.school.application.membership_rows import ensure_member
from app.domains.school.application.workspace_ports import (
    InviteRecord,
    MemberRecord,
    NewInvite,
    WorkspaceRecord,
)
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models.membership import SchoolInvite, SchoolMember
from app.domains.school.models.structure import Class, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.models import User
from app.shared.time import as_utc

_INVITER = aliased(User)


def _invite(row: SchoolInvite, inviter_name: str | None) -> InviteRecord:
    return InviteRecord(
        invite_id=row.id,
        school_id=row.school_id,
        email=row.email,
        invited_by_name=inviter_name or "",
        created_at=as_utc(row.created_at),
        expires_at=as_utc(row.expires_at),
        accepted_at=as_utc(row.accepted_at) if row.accepted_at else None,
        revoked_at=as_utc(row.revoked_at) if row.revoked_at else None,
        emailed=row.emailed,
    )


class SqlAlchemyWorkspaceStore:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def workspaces_of(self, user_id: uuid.UUID) -> list[WorkspaceRecord]:
        rows = await self._db.execute(
            select(School.id, School.name, SchoolMember.role)
            .join(SchoolMember, SchoolMember.school_id == School.id)
            .where(SchoolMember.user_id == user_id)
            .order_by(SchoolMember.created_at, SchoolMember.school_id)
        )
        return [WorkspaceRecord(school_id, name, role) for school_id, name, role in rows]

    async def workspace_name(self, school_id: uuid.UUID) -> str | None:
        name: str | None = await self._db.scalar(select(School.name).where(School.id == school_id))
        return name

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None:
        role: WorkspaceRole | None = await self._db.scalar(
            select(SchoolMember.role).where(
                SchoolMember.school_id == school_id, SchoolMember.user_id == user_id
            )
        )
        return role

    async def members(self, school_id: uuid.UUID) -> list[MemberRecord]:
        owner_first = case((SchoolMember.role == WorkspaceRole.OWNER, 0), else_=1)
        rows = await self._db.execute(
            select(User.id, User.full_name, User.email, SchoolMember.role, SchoolMember.created_at)
            .join(SchoolMember, SchoolMember.user_id == User.id)
            .where(SchoolMember.school_id == school_id)
            .order_by(owner_first, SchoolMember.created_at, User.id)
        )
        return [
            MemberRecord(user_id, name or "", email, role, as_utc(joined))
            for user_id, name, email, role, joined in rows
        ]

    async def invites(self, school_id: uuid.UUID) -> list[InviteRecord]:
        rows = await self._db.execute(
            select(SchoolInvite, _INVITER.full_name)
            .join(_INVITER, _INVITER.id == SchoolInvite.invited_by)
            .where(
                SchoolInvite.school_id == school_id,
                SchoolInvite.accepted_at.is_(None),
                SchoolInvite.revoked_at.is_(None),
            )
            .order_by(SchoolInvite.created_at.desc(), SchoolInvite.id)
        )
        return [_invite(row, name) for row, name in rows]

    async def invite_by_token(self, token_hash: str) -> InviteRecord | None:
        found = (
            await self._db.execute(
                select(SchoolInvite, _INVITER.full_name)
                .join(_INVITER, _INVITER.id == SchoolInvite.invited_by)
                .where(SchoolInvite.token_hash == token_hash)
            )
        ).first()
        return _invite(found[0], found[1]) if found else None

    async def add_invite(self, invite: NewInvite) -> InviteRecord:
        row = SchoolInvite(
            school_id=invite.school_id,
            email=invite.email,
            token_hash=invite.token_hash,
            invited_by=invite.invited_by,
            expires_at=invite.expires_at,
            emailed=False,
        )
        self._db.add(row)
        await self._db.flush()
        inviter = await self._db.scalar(select(User.full_name).where(User.id == invite.invited_by))
        return _invite(row, inviter)

    async def mark_emailed(self, invite_id: uuid.UUID) -> None:
        await self._db.execute(
            update(SchoolInvite).where(SchoolInvite.id == invite_id).values(emailed=True)
        )

    async def revoke_invite(self, invite_id: uuid.UUID, at: datetime) -> None:
        await self._db.execute(
            update(SchoolInvite).where(SchoolInvite.id == invite_id).values(revoked_at=at)
        )

    async def accept_invite(self, invite_id: uuid.UUID, user_id: uuid.UUID, at: datetime) -> bool:
        claimed = await self._db.execute(
            update(SchoolInvite)
            .where(
                SchoolInvite.id == invite_id,
                SchoolInvite.accepted_at.is_(None),
                SchoolInvite.revoked_at.is_(None),
            )
            .values(accepted_at=at, accepted_by=user_id)
        )
        return isinstance(claimed, CursorResult) and claimed.rowcount == 1

    async def invites_sent_since(self, school_id: uuid.UUID, since: datetime) -> int:
        sent = await self._db.scalar(
            select(func.count())
            .select_from(SchoolInvite)
            .where(SchoolInvite.school_id == school_id, SchoolInvite.created_at >= since)
        )
        return sent or 0

    async def add_member(
        self, school_id: uuid.UUID, user_id: uuid.UUID, role: WorkspaceRole
    ) -> None:
        await ensure_member(self._db, school_id=school_id, user_id=user_id, role=role)

    async def remove_member(self, school_id: uuid.UUID, user_id: uuid.UUID) -> None:
        """Remove the member and unassign their subjects, so a return starts with none."""
        await self._db.execute(
            delete(SchoolMember).where(
                SchoolMember.school_id == school_id, SchoolMember.user_id == user_id
            )
        )
        offerings = (
            select(TermClassSubject.id)
            .join(Class, Class.id == TermClassSubject.class_id)
            .where(Class.school_id == school_id)
        )
        await self._db.execute(
            update(TeacherWorkspace)
            .where(
                TeacherWorkspace.teacher_id == user_id,
                TeacherWorkspace.term_class_subject_id.in_(offerings),
            )
            .values(assigned=False)
        )

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
