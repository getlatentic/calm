"""What adding plugins to a workspace reads and writes, as the port its adapter implements."""

from __future__ import annotations

import uuid
from typing import Protocol

from app.domains.content.plugins.library import LibraryPlugin
from app.domains.school.domain.membership import WorkspaceRole


class WorkspacePluginStore(Protocol):
    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None: ...

    async def added(self, school_id: uuid.UUID) -> set[str]:
        """The library folders the workspace has added."""
        ...

    async def add(self, school_id: uuid.UUID, folder: str, added_by: uuid.UUID) -> None: ...

    async def remove(self, school_id: uuid.UUID, folder: str) -> None: ...

    async def install(self, plugin: LibraryPlugin, by: str) -> None:
        """Register what the plugin makes at the library's version, so a class can make it."""
        ...

    async def school_of_plan_version(self, plan_version_id: str) -> uuid.UUID | None:
        """The workspace of the class the plan version's lesson is taught in."""
        ...

    async def workspaces_of(self, user_id: uuid.UUID) -> list[uuid.UUID]: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...
