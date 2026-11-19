"""What setting up a class reads and writes, as the port its adapter implements."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Protocol

from app.domains.school.domain.membership import WorkspaceRole


@dataclass(frozen=True)
class Curriculum:
    """A course a class can be set up from: its scheme of work for every term of the year."""

    course_id: uuid.UUID
    name: str
    #: The terms its scheme of work covers, in the order they are taught.
    terms: tuple[str, ...]


class ClassSetupStore(Protocol):
    async def curricula(self) -> list[Curriculum]:
        """Every course whose template scheme of work covers every term the template teaches."""
        ...

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None: ...

    async def has_class(self, school_id: uuid.UUID, name: str) -> bool: ...

    async def add_class(
        self,
        *,
        school_id: uuid.UUID,
        curriculum: Curriculum,
        name: str,
        current_term: str,
        primary_for: uuid.UUID,
    ) -> uuid.UUID:
        """The class with the curriculum's scheme of work for each term, taught by every member.

        ``primary_for`` opens on the current term, in place of any class they opened before.
        Answers that teacher's class workspace for it.
        """
        ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
