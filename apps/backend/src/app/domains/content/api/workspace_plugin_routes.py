"""The library plugins of a workspace: its members see them, its owner adds and removes them."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.application import workspace_plugins
from app.domains.content.application.errors import ContentError
from app.domains.content.infrastructure.workspace_plugin_store import SqlAlchemyWorkspacePlugins
from app.shared.auth import Actor, get_actor

router = APIRouter(prefix="/workspaces/{workspace_id}/plugins", tags=["workspaces"])


class WorkspacePluginResponse(BaseModel):
    folder: str
    description: str
    version: str
    #: The materials it adds, by label.
    adds: list[str]
    added: bool


class WorkspacePluginsResponse(BaseModel):
    plugins: list[WorkspacePluginResponse]
    #: The caller owns the workspace, so they add and remove its plugins.
    can_change: bool


def _store(db: AsyncSession = Depends(get_db)) -> SqlAlchemyWorkspacePlugins:
    return SqlAlchemyWorkspacePlugins(db)


def _user_id(actor: Actor) -> uuid.UUID:
    if actor.teacher_id is None:
        raise HTTPException(403, "sign in to use a workspace")
    return actor.teacher_id


async def _answer(
    store: SqlAlchemyWorkspacePlugins, workspace_id: uuid.UUID, actor: Actor
) -> WorkspacePluginsResponse:
    found = await workspace_plugins.plugins_of(
        store, school_id=workspace_id, user_id=_user_id(actor)
    )
    return WorkspacePluginsResponse(
        plugins=[
            WorkspacePluginResponse(
                folder=each.plugin.folder,
                description=each.plugin.description,
                version=each.plugin.version,
                adds=[p.definition.label for p in each.plugin.plugins if p.definition is not None],
                added=each.added,
            )
            for each in found.plugins
        ],
        can_change=found.can_change,
    )


@router.get("", response_model=WorkspacePluginsResponse)
async def list_workspace_plugins(
    workspace_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspacePlugins = Depends(_store),
) -> WorkspacePluginsResponse:
    """Every library plugin, each saying whether the workspace has added it."""
    try:
        return await _answer(store, workspace_id, actor)
    except ContentError as error:
        raise HTTPException(error.status_code, error.detail) from error


@router.put("/{folder}", response_model=WorkspacePluginsResponse)
async def add_workspace_plugin(
    workspace_id: uuid.UUID,
    folder: str,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspacePlugins = Depends(_store),
) -> WorkspacePluginsResponse:
    """Add a library plugin, so the workspace's classes can make its materials."""
    try:
        await workspace_plugins.add(
            store,
            school_id=workspace_id,
            user_id=_user_id(actor),
            by=actor.display_name,
            folder=folder,
        )
        return await _answer(store, workspace_id, actor)
    except ContentError as error:
        raise HTTPException(error.status_code, error.detail) from error


@router.delete("/{folder}", response_model=WorkspacePluginsResponse)
async def remove_workspace_plugin(
    workspace_id: uuid.UUID,
    folder: str,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspacePlugins = Depends(_store),
) -> WorkspacePluginsResponse:
    """Stop the workspace's classes making the plugin's materials; what was made stays."""
    try:
        await workspace_plugins.remove(
            store, school_id=workspace_id, user_id=_user_id(actor), folder=folder
        )
        return await _answer(store, workspace_id, actor)
    except ContentError as error:
        raise HTTPException(error.status_code, error.detail) from error
