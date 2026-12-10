"""Set up a class in a workspace, or add a subject to one: a curriculum's scheme of work.

The owner picks the curriculum and says which term they are teaching now. A new class is also
named. The subject gets the curriculum's scheme of work for every term, and the owner who set
it up teaches it; the owner assigns any other member to it (``class_teaching``).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import date

from app.domains.school.application.class_setup_ports import (
    ClassSetupStore,
    Curriculum,
)
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.workspaces import Person
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.domain.term_of_year import term_of_year

#: The longest class name the classes table keeps.
NAME_LIMIT = 32


async def add_class(
    store: ClassSetupStore,
    *,
    school_id: uuid.UUID,
    caller: Person,
    course_id: uuid.UUID,
    name: str,
    current_term: str,
) -> uuid.UUID:
    """Answer the caller's class workspace for the current term, to open it on."""
    curriculum = await _owner_and_curriculum(store, school_id, caller, course_id, current_term)
    class_name = " ".join(name.split())
    if not class_name or len(class_name) > NAME_LIMIT:
        raise SchoolApplicationError(422, f"name the class in 1 to {NAME_LIMIT} characters")
    if await store.has_class(school_id, class_name):
        raise SchoolApplicationError(409, f"this workspace already has a class {class_name}")
    class_id = await store.add_class(
        school_id=school_id, name=class_name, grade_level_id=curriculum.grade_level_id
    )
    return await _open(store, school_id, class_id, curriculum, current_term, caller)


@dataclass(frozen=True)
class FirstClass:
    """The class a new teacher is given: one curriculum, opened on the term ``today`` falls in."""

    curriculum: Curriculum
    term: str


async def first_class_choice(store: ClassSetupStore, today: date) -> FirstClass | None:
    """The first class, when one curriculum is all a class can be set up from; else None."""
    curricula = await store.curricula()
    if len(curricula) != 1:
        return None
    curriculum = curricula[0]
    term = term_of_year(today, await store.terms())
    return FirstClass(curriculum, term if term in curriculum.terms else curriculum.terms[0])


async def set_up_first_class(
    store: ClassSetupStore, *, school_id: uuid.UUID, caller: Person, today: date
) -> uuid.UUID | None:
    """A new teacher's class, when no question has more than one answer (``first_class_choice``).

    The class is named for the curriculum's grade. Answers the class workspace, or None when there
    is a choice for the teacher to make.
    """
    choice = await first_class_choice(store, today)
    if choice is None:
        return None
    return await add_class(
        store,
        school_id=school_id,
        caller=caller,
        course_id=choice.curriculum.course_id,
        name=choice.curriculum.grade,
        current_term=choice.term,
    )


async def add_subject(
    store: ClassSetupStore,
    *,
    school_id: uuid.UUID,
    class_id: uuid.UUID,
    caller: Person,
    course_id: uuid.UUID,
    current_term: str,
) -> uuid.UUID:
    """Teach the class another curriculum; answer the caller's class workspace to open it on."""
    curriculum = await _owner_and_curriculum(store, school_id, caller, course_id, current_term)
    classroom = await store.class_in(school_id, class_id)
    if classroom is None:
        raise SchoolApplicationError(404, "there is no such class in this workspace")
    if course_id in classroom.course_ids:
        raise SchoolApplicationError(409, f"{classroom.name} is already taught {curriculum.name}")
    if curriculum.grade_level_id != classroom.grade_level_id:
        raise SchoolApplicationError(
            422, f"{curriculum.name} is for another grade than {classroom.name}"
        )
    return await _open(store, school_id, class_id, curriculum, current_term, caller)


async def _owner_and_curriculum(
    store: ClassSetupStore,
    school_id: uuid.UUID,
    caller: Person,
    course_id: uuid.UUID,
    current_term: str,
) -> Curriculum:
    if await store.role_of(school_id, caller.user_id) is not WorkspaceRole.OWNER:
        raise SchoolApplicationError(403, "only the workspace's owner sets up a class")
    curriculum = await _curriculum(store, course_id)
    if current_term not in curriculum.terms:
        raise SchoolApplicationError(
            422, f"{curriculum.name} is taught in {', '.join(curriculum.terms)}"
        )
    return curriculum


async def _open(
    store: ClassSetupStore,
    school_id: uuid.UUID,
    class_id: uuid.UUID,
    curriculum: Curriculum,
    current_term: str,
    caller: Person,
) -> uuid.UUID:
    opened = await store.add_subject(
        class_id=class_id, curriculum=curriculum, current_term=current_term, teacher=caller.user_id
    )
    await store.set_current_term(school_id, current_term)
    await store.commit()
    return opened


async def _curriculum(store: ClassSetupStore, course_id: uuid.UUID) -> Curriculum:
    for curriculum in await store.curricula():
        if curriculum.course_id == course_id:
            return curriculum
    raise SchoolApplicationError(404, "there is no such curriculum to set up a class from")
