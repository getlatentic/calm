"""A teacher's own settings: which optional materials they use, and whether runs replay."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.domain.preferences import is_optional
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.teacher_preferences import TeacherPreferences
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.schema_base import StrictRequest

router = APIRouter(prefix="/content/preferences", tags=["content"])


class OptionalMaterial(BaseModel):
    type: str
    label: str
    enabled: bool


class PreferencesResponse(BaseModel):
    materials: list[OptionalMaterial]
    replay_runs: bool


class Switch(StrictRequest):
    enabled: bool


async def _read(db: AsyncSession, actor: Actor) -> PreferencesResponse:
    hidden = await TeacherPreferences().hidden(db, actor.auth_id)
    catalogue = build_content_catalogue()
    optional = [
        definition
        for definition, _ in await catalogue.types(db)
        if is_optional(definition, retired=await catalogue.retired(db, definition.slug))
    ]
    return PreferencesResponse(
        materials=[
            OptionalMaterial(
                type=definition.slug, label=definition.label, enabled=definition.slug not in hidden
            )
            for definition in optional
        ],
        replay_runs=await TeacherPreferences().replays(db, actor.auth_id),
    )


@router.get("", response_model=PreferencesResponse)
async def read_preferences(
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> PreferencesResponse:
    """The optional materials, each on or off for this teacher, and whether their runs replay."""
    return await _read(db, actor)


@router.put("/materials/{type}", response_model=PreferencesResponse)
async def switch_material(
    type: str,
    body: Switch,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> PreferencesResponse:
    """Turn an optional material on or off for this teacher. The core materials stay on."""
    if type not in {material.type for material in (await _read(db, actor)).materials}:
        raise HTTPException(status_code=422, detail="material_is_always_on")
    await TeacherPreferences().set_material(db, actor.auth_id, type, body.enabled)
    await db.commit()
    return await _read(db, actor)


@router.put("/replay", response_model=PreferencesResponse)
async def switch_replay(
    body: Switch,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> PreferencesResponse:
    """Play back a recorded run for this teacher's requests, instead of calling a model."""
    await TeacherPreferences().set_replay(db, actor.auth_id, body.enabled)
    await db.commit()
    return await _read(db, actor)
