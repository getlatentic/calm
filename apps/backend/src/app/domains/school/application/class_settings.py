"""Change a class once it is set up: its name. Its grade and subjects come from setting it up."""

from __future__ import annotations

import uuid
from typing import Protocol

from app.domains.school.application.class_setup import NAME_LIMIT
from app.domains.school.application.class_setup_ports import ClassRecord
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.workspaces import Person
from app.domains.school.domain.membership import WorkspaceRole


class ClassSettingsStore(Protocol):
    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None: ...

    async def class_in(self, school_id: uuid.UUID, class_id: uuid.UUID) -> ClassRecord | None: ...

    async def has_class(self, school_id: uuid.UUID, name: str) -> bool: ...

    async def rename_class(self, class_id: uuid.UUID, name: str) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


async def rename_class(
    store: ClassSettingsStore,
    *,
    school_id: uuid.UUID,
    class_id: uuid.UUID,
    caller: Person,
    name: str,
) -> None:
    """The owner renames a class, such as "JSS1" to "JSS1 Gold", to tell it from another arm."""
    if await store.role_of(school_id, caller.user_id) is not WorkspaceRole.OWNER:
        raise SchoolApplicationError(403, "only the workspace's owner renames a class")
    classroom = await store.class_in(school_id, class_id)
    if classroom is None:
        raise SchoolApplicationError(404, "there is no such class in this workspace")
    class_name = " ".join(name.split())
    if not class_name or len(class_name) > NAME_LIMIT:
        raise SchoolApplicationError(422, f"name the class in 1 to {NAME_LIMIT} characters")
    if class_name == classroom.name:
        return
    if await store.has_class(school_id, class_name):
        raise SchoolApplicationError(409, f"this workspace already has a class {class_name}")
    await store.rename_class(class_id, class_name)
    await store.commit()
