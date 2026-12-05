"""What assigning teachers to the subjects of a workspace's classes reads and writes."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Protocol

from app.domains.school.domain.membership import WorkspaceRole


@dataclass(frozen=True)
class SubjectTeacher:
    user_id: uuid.UUID
    name: str


@dataclass(frozen=True)
class ClassSubject:
    course_id: uuid.UUID
    #: The course's name, such as "JSS1 Mathematics"; ``subject`` is the subject's alone.
    name: str
    subject: str
    teachers: tuple[SubjectTeacher, ...]


@dataclass(frozen=True)
class WorkspaceClass:
    class_id: uuid.UUID
    name: str
    grade_level_id: uuid.UUID
    #: The grade's name, such as "JSS1".
    grade: str
    subjects: tuple[ClassSubject, ...]


class ClassTeachingStore(Protocol):
    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None: ...

    async def classes(self, school_id: uuid.UUID) -> list[WorkspaceClass]:
        """The workspace's classes by name, each subject with the members assigned to it."""
        ...

    async def set_teaching(
        self, *, class_id: uuid.UUID, course_id: uuid.UUID, user_id: uuid.UUID, teaches: bool
    ) -> None:
        """Assign the member to the subject of the class for every term, or unassign them."""
        ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
