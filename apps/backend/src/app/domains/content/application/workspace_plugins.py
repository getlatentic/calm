"""The library plugins a workspace's owner adds, and the materials that makes available.

A library plugin is the app's own, so adding it registers what it makes for the whole app; a
class can make it only once its workspace has added it. Built-in and shipped materials are
available in every workspace.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from app.domains.content.application.errors import ContentError
from app.domains.content.application.workspace_plugin_ports import WorkspacePluginStore
from app.domains.content.domain.workspace_plugins import types_off
from app.domains.content.plugins.library import LibraryPlugin, in_library, library_plugin
from app.domains.school.domain.membership import WorkspaceRole


@dataclass(frozen=True)
class WorkspacePlugin:
    plugin: LibraryPlugin
    added: bool


@dataclass(frozen=True)
class WorkspacePlugins:
    plugins: list[WorkspacePlugin]
    #: The caller owns the workspace, so they add and remove its plugins.
    can_change: bool


def _library_types() -> dict[str, frozenset[str]]:
    return {
        plugin.folder: frozenset(p.slug for p in plugin.plugins if p.definition is not None)
        for plugin in in_library()
    }


async def plugins_of(
    store: WorkspacePluginStore, *, school_id: uuid.UUID, user_id: uuid.UUID
) -> WorkspacePlugins:
    """Every library plugin, each saying whether the workspace has added it."""
    role = await store.role_of(school_id, user_id)
    if role is None:
        raise ContentError(404, "workspace_not_found")
    added = await store.added(school_id)
    return WorkspacePlugins(
        plugins=[WorkspacePlugin(plugin, plugin.folder in added) for plugin in in_library()],
        can_change=role is WorkspaceRole.OWNER,
    )


async def _owner_only(
    store: WorkspacePluginStore, school_id: uuid.UUID, user_id: uuid.UUID
) -> None:
    role = await store.role_of(school_id, user_id)
    if role is None:
        raise ContentError(404, "workspace_not_found")
    if role is not WorkspaceRole.OWNER:
        raise ContentError(403, "only_the_owner_changes_plugins")


async def add(
    store: WorkspacePluginStore,
    *,
    school_id: uuid.UUID,
    user_id: uuid.UUID,
    by: str,
    folder: str,
) -> None:
    """Add a library plugin to the workspace; adding it again changes nothing."""
    await _owner_only(store, school_id, user_id)
    plugin = library_plugin(folder)
    if plugin is None:
        raise ContentError(404, "plugin_not_in_the_library")
    if folder in await store.added(school_id):
        return
    await store.install(plugin, by)
    await store.add(school_id, folder, user_id)
    await store.commit()


async def remove(
    store: WorkspacePluginStore, *, school_id: uuid.UUID, user_id: uuid.UUID, folder: str
) -> None:
    """Stop the workspace's classes making the plugin's materials. What was made stays."""
    await _owner_only(store, school_id, user_id)
    await store.remove(school_id, folder)
    await store.commit()


async def types_off_in(store: WorkspacePluginStore, school_id: uuid.UUID) -> set[str]:
    """The library types the workspace's classes cannot make."""
    return types_off(_library_types(), await store.added(school_id))


async def types_off_for_plan(store: WorkspacePluginStore, plan_version_id: str) -> set[str]:
    """The library types the plan version's class cannot make: all of them outside a workspace."""
    school_id = await store.school_of_plan_version(plan_version_id)
    added = await store.added(school_id) if school_id is not None else set()
    return types_off(_library_types(), added)


async def types_off_everywhere_for(store: WorkspacePluginStore, user_id: uuid.UUID) -> set[str]:
    """The library types none of the person's workspaces can make."""
    library = _library_types()
    off = types_off(library, set())
    for school_id in await store.workspaces_of(user_id):
        off &= types_off(library, await store.added(school_id))
    return off
