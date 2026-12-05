"""What setting up a class reads and writes, as the port its adapter implements."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Protocol

from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.domain.term_of_year import TermDates


@dataclass(frozen=True)
class Curriculum:
    """A course a class can be set up from: its scheme of work for every term of the year."""

    course_id: uuid.UUID
    name: str
    #: The terms its scheme of work covers, in the order they are taught.
    terms: tuple[str, ...]
    #: The grade it is taught to; a class takes only its own grade's curricula.
    grade_level_id: uuid.UUID
    #: The grade's name, such as "JSS1", and the subject's, such as "Mathematics".
    grade: str
    subject: str


@dataclass(frozen=True)
class ClassRecord:
    class_id: uuid.UUID
    name: str
    grade_level_id: uuid.UUID
    #: The curricula the class is taught already.
    course_ids: frozenset[uuid.UUID]


class ClassSetupStore(Protocol):
    async def curricula(self) -> list[Curriculum]:
        """Every course whose template scheme of work covers every term the template teaches."""
        ...

    async def terms(self) -> list[TermDates]:
        """Every term the school calendar has dates for."""
        ...

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None: ...

    async def has_class(self, school_id: uuid.UUID, name: str) -> bool: ...

    async def class_in(self, school_id: uuid.UUID, class_id: uuid.UUID) -> ClassRecord | None: ...

    async def add_class(
        self, *, school_id: uuid.UUID, name: str, grade_level_id: uuid.UUID
    ) -> uuid.UUID: ...

    async def add_subject(
        self,
        *,
        class_id: uuid.UUID,
        curriculum: Curriculum,
        current_term: str,
        teacher: uuid.UUID,
    ) -> uuid.UUID:
        """The curriculum's scheme of work for each term, taught by ``teacher`` alone.

        ``teacher`` opens on the current term, in place of any class they opened before.
        Answers that teacher's class workspace for it.
        """
        ...

    async def set_current_term(self, school_id: uuid.UUID, term: str) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
