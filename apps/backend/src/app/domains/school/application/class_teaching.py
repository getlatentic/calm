"""Who teaches which subject of a workspace's classes: the owner assigns each member.

A member assigned to a subject teaches it in every term of the class. A new member teaches
nothing until the owner assigns them; an unassigned teacher keeps their history and reaches
none of it.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.domains.school.application.class_teaching_ports import (
    ClassTeachingStore,
    WorkspaceClass,
)
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.workspaces import Person
from app.domains.school.domain.membership import WorkspaceRole


@dataclass(frozen=True)
class WorkspaceTeaching:
    classes: list[WorkspaceClass]
    #: The caller owns the workspace, so they assign its teachers.
    can_change: bool


async def teaching_of(
    store: ClassTeachingStore, *, school_id: uuid.UUID, caller: Person
) -> WorkspaceTeaching:
    """The workspace's classes and who teaches each subject; members only."""
    role = await store.role_of(school_id, caller.user_id)
    if role is None:
        raise SchoolApplicationError(404, "workspace_not_found")
    return WorkspaceTeaching(await store.classes(school_id), role is WorkspaceRole.OWNER)


async def assign(
    store: ClassTeachingStore,
    *,
    school_id: uuid.UUID,
    class_id: uuid.UUID,
    course_id: uuid.UUID,
    caller: Person,
    teacher_id: uuid.UUID,
    teaches: bool,
) -> None:
    """Assign a member to a subject of a class, or unassign them; the owner alone does."""
    role = await store.role_of(school_id, caller.user_id)
    if role is None:
        raise SchoolApplicationError(404, "workspace_not_found")
    if role is not WorkspaceRole.OWNER:
        raise SchoolApplicationError(403, "only the workspace's owner assigns teachers")
    if await store.role_of(school_id, teacher_id) is None:
        raise SchoolApplicationError(422, "assign a member of this workspace")
    subjects = {
        (classroom.class_id, subject.course_id)
        for classroom in await store.classes(school_id)
        for subject in classroom.subjects
    }
    if (class_id, course_id) not in subjects:
        raise SchoolApplicationError(404, "this workspace has no such class subject")
    await store.set_teaching(
        class_id=class_id, course_id=course_id, user_id=teacher_id, teaches=teaches
    )
    await store.commit()
