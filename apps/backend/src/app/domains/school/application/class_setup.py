"""Set up a class in a workspace: a curriculum's scheme of work, named and opened on a term.

A teacher who signs up has an empty workspace. They pick the curriculum, name their class
and say which term they are teaching now; the class gets the curriculum's scheme of work for
every term, and every member of the workspace teaches it.
"""

from __future__ import annotations

import uuid

from app.domains.school.application.class_setup_ports import ClassSetupStore, Curriculum
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.workspaces import Person
from app.domains.school.domain.membership import WorkspaceRole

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
    if await store.role_of(school_id, caller.user_id) is not WorkspaceRole.OWNER:
        raise SchoolApplicationError(403, "only the workspace's owner adds a class")
    curriculum = await _curriculum(store, course_id)
    if current_term not in curriculum.terms:
        raise SchoolApplicationError(
            422, f"{curriculum.name} is taught in {', '.join(curriculum.terms)}"
        )
    class_name = " ".join(name.split())
    if not class_name or len(class_name) > NAME_LIMIT:
        raise SchoolApplicationError(422, f"name the class in 1 to {NAME_LIMIT} characters")
    if await store.has_class(school_id, class_name):
        raise SchoolApplicationError(409, f"this workspace already has a class {class_name}")
    opened = await store.add_class(
        school_id=school_id,
        curriculum=curriculum,
        name=class_name,
        current_term=current_term,
        primary_for=caller.user_id,
    )
    await store.commit()
    return opened


async def _curriculum(store: ClassSetupStore, course_id: uuid.UUID) -> Curriculum:
    for curriculum in await store.curricula():
        if curriculum.course_id == course_id:
            return curriculum
    raise SchoolApplicationError(404, "there is no such curriculum to set up a class from")
