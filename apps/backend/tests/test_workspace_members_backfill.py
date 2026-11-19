"""Every teacher with a class in a workspace becomes a member of it, once.

The person a personal workspace was made for owns it; anyone else teaching there is a teacher.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, School, SchoolMember, TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from migrations.data.workspace_members import add_workspace_members


async def _class_in(db: AsyncSession, code: str, *teachers: uuid.UUID) -> uuid.UUID:
    school = School(name=f"School {uuid.uuid4().hex[:8]}", code=code)
    db.add(school)
    await db.flush()
    classroom = Class(name="JSS1", school_id=school.id, grade_level_id=uuid.uuid4())
    db.add(classroom)
    await db.flush()
    offering = TermClassSubject(
        course_id=uuid.uuid4(), class_id=classroom.id, term="First Term", year="2026"
    )
    db.add(offering)
    await db.flush()
    db.add_all(
        [TeacherWorkspace(teacher_id=t, term_class_subject_id=offering.id) for t in teachers]
    )
    await db.flush()
    return school.id


@pytest.mark.asyncio
async def test_teachers_become_members_and_the_personal_workspaces_owner_owns_it(
    db: AsyncSession,
) -> None:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    ada, bisi = uuid.uuid4(), uuid.uuid4()
    personal = await _class_in(db, f"T-{ada.hex[:16]}", ada, bisi)
    research = await _class_in(db, f"R-{uuid.uuid4().hex[:8]}", bisi)
    await db.commit()

    first = await (await db.connection()).run_sync(add_workspace_members)
    again = await (await db.connection()).run_sync(add_workspace_members)

    rows = {
        (m.school_id, m.user_id): m.role
        for m in await db.scalars(
            select(SchoolMember).where(SchoolMember.school_id.in_([personal, research]))
        )
    }
    assert rows == {
        (personal, ada): WorkspaceRole.OWNER,
        (personal, bisi): WorkspaceRole.TEACHER,
        (research, bisi): WorkspaceRole.TEACHER,
    }
    assert (first.owners, first.teachers) == (1, 2)
    assert (again.owners, again.teachers) == (0, 0)
