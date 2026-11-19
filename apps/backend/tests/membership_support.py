"""A class in a workspace of its own, with a teacher as a member of it.

A teacher reaches a class through a class workspace only while they belong to the workspace
that holds the class; tests that make a class workspace make this membership beside it.
"""

from __future__ import annotations

import uuid

from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, SchoolMember


def class_with_teacher(
    class_id: uuid.UUID, teacher_id: uuid.UUID, name: str | None = None
) -> list[object]:
    """The class in a new workspace, and the teacher's membership of it.

    Rows to add with foreign-key checks off, as these tests add their other rows.
    """
    school_id = uuid.uuid4()
    return [
        Class(
            id=class_id,
            name=name or f"Class {class_id.hex[:8]}",
            school_id=school_id,
            grade_level_id=uuid.uuid4(),
        ),
        SchoolMember(school_id=school_id, user_id=teacher_id, role=WorkspaceRole.TEACHER),
    ]
