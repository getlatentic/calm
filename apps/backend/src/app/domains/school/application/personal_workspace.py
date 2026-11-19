"""The workspace a teacher who signs up owns: empty until they set up a class in it."""

from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.application.membership_rows import ensure_member
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models.structure import School
from app.domains.teaching.domain import OWN_SCHOOL_CODE_PREFIX


async def create_personal_workspace(
    db: AsyncSession, *, teacher_id: uuid.UUID, teacher_name: str
) -> uuid.UUID:
    """Make the teacher's own workspace, with them as its owner; flushed, not committed.

    School names are unique, so the name carries part of the teacher's id.
    """
    name = f"{teacher_name}'s classes"[:118]
    school = School(
        name=f"{name} ({teacher_id.hex[:8]})",
        code=f"{OWN_SCHOOL_CODE_PREFIX}{teacher_id.hex[:16]}",
    )
    db.add(school)
    await db.flush()
    await ensure_member(db, school_id=school.id, user_id=teacher_id, role=WorkspaceRole.OWNER)
    return school.id
