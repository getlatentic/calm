"""Membership rows: the one way a person is made a member of a workspace."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models.membership import SchoolMember
from app.domains.school.models.structure import Class
from app.domains.school.models.subject_offerings import TermClassSubject


async def ensure_member(
    db: AsyncSession,
    *,
    school_id: uuid.UUID,
    user_id: uuid.UUID,
    role: WorkspaceRole = WorkspaceRole.TEACHER,
) -> None:
    """Make the person a member with ``role``, flushed; an owner is never made a teacher."""
    member = await db.scalar(
        select(SchoolMember).where(
            SchoolMember.school_id == school_id, SchoolMember.user_id == user_id
        )
    )
    if member is None:
        db.add(SchoolMember(school_id=school_id, user_id=user_id, role=role))
    elif role is WorkspaceRole.OWNER:
        member.role = WorkspaceRole.OWNER
    await db.flush()


async def ensure_member_of_offering(
    db: AsyncSession, *, term_class_subject_id: uuid.UUID, user_id: uuid.UUID
) -> None:
    """Make a teacher given a class a member of the workspace that holds the class."""
    school_id = await db.scalar(
        select(Class.school_id)
        .join(TermClassSubject, TermClassSubject.class_id == Class.id)
        .where(TermClassSubject.id == term_class_subject_id)
    )
    if school_id is not None:
        await ensure_member(db, school_id=school_id, user_id=user_id)
