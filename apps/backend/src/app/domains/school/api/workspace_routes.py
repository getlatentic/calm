"""A person's workspaces, their members, and the invitations into them.

Who may do what is decided by membership in the workspace, not by role: the owner manages
members and invitations, a member sees who belongs, and anyone else sees nothing of it.
"""

from __future__ import annotations

import os
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.cors import allowed_origin
from app.db.deps import get_db
from app.domains.school.application import workspaces
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.workspace_ports import InviteRecord
from app.domains.school.infrastructure.invite_mailer import CloudflareInviteMailer
from app.domains.school.infrastructure.workspace_store import SqlAlchemyWorkspaceStore
from app.domains.users.api.guest_routes import refuses_guests
from app.shared.auth import Actor, get_actor
from app.shared.schema_base import StrictRequest

router = APIRouter(tags=["workspaces"])


class WorkspaceSummary(BaseModel):
    id: uuid.UUID
    name: str
    role: str


class MemberResponse(BaseModel):
    user_id: uuid.UUID
    name: str
    email: str | None
    role: str
    joined_at: datetime


class InviteResponse(BaseModel):
    id: uuid.UUID
    email: str
    invited_by: str
    created_at: datetime
    expires_at: datetime
    emailed: bool


class WorkspaceResponse(BaseModel):
    id: uuid.UUID
    name: str
    role: str
    members: list[MemberResponse]
    invites: list[InviteResponse]


class InviteRequest(StrictRequest):
    email: str = Field(min_length=3, max_length=255)


class InviteSentResponse(BaseModel):
    invite: InviteResponse
    link: str


class InvitePreviewResponse(BaseModel):
    workspace: str
    invited_by: str
    email: str
    status: str


class InviteAcceptedResponse(BaseModel):
    workspace_id: uuid.UUID


def _store(db: AsyncSession = Depends(get_db)) -> SqlAlchemyWorkspaceStore:
    return SqlAlchemyWorkspaceStore(db)


def person_of(actor: Actor) -> workspaces.Person:
    if actor.teacher_id is None:
        raise HTTPException(403, "sign in to use a workspace")
    if actor.password_change_required:
        raise HTTPException(403, "Change your password first.")
    return workspaces.Person(actor.teacher_id, actor.full_name or "", actor.email)


def _invite(record: InviteRecord) -> InviteResponse:
    return InviteResponse(
        id=record.invite_id,
        email=record.email,
        invited_by=record.invited_by_name,
        created_at=record.created_at,
        expires_at=record.expires_at,
        emailed=record.emailed,
    )


def refusal(error: SchoolApplicationError) -> HTTPException:
    return HTTPException(error.status_code, error.detail)


@router.get("/workspaces", response_model=list[WorkspaceSummary])
async def my_workspaces(
    actor: Actor = Depends(get_actor), store: SqlAlchemyWorkspaceStore = Depends(_store)
) -> list[WorkspaceSummary]:
    """The workspaces the caller belongs to, with their role in each."""
    found = await store.workspaces_of(person_of(actor).user_id)
    return [WorkspaceSummary(id=w.school_id, name=w.name, role=w.role.value) for w in found]


@router.get("/workspaces/{workspace_id}", response_model=WorkspaceResponse)
async def workspace(
    workspace_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspaceStore = Depends(_store),
) -> WorkspaceResponse:
    try:
        view = await workspaces.view_workspace(store, workspace_id, person_of(actor))
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return WorkspaceResponse(
        id=workspace_id,
        name=view.name,
        role=view.role.value,
        members=[
            MemberResponse(
                user_id=m.user_id,
                name=m.name,
                email=m.email,
                role=m.role.value,
                joined_at=m.joined_at,
            )
            for m in view.members
        ],
        invites=[_invite(record) for record in view.invites],
    )


@router.post(
    "/workspaces/{workspace_id}/invites",
    response_model=InviteSentResponse,
    dependencies=[Depends(refuses_guests)],
)
async def invite(
    workspace_id: uuid.UUID,
    payload: InviteRequest,
    origin: str | None = Header(default=None),
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspaceStore = Depends(_store),
) -> InviteSentResponse:
    """Invite an email address; the link is answered once, and emailed when email is set up."""
    link_base = allowed_origin(origin, os.environ.get("CORS_ALLOWED_ORIGINS", ""))
    if link_base is None:
        raise HTTPException(400, "invite from the CALM app, so the link opens it")
    try:
        sent = await workspaces.invite(
            store,
            CloudflareInviteMailer(),
            school_id=workspace_id,
            caller=person_of(actor),
            email=payload.email,
            link_base=link_base,
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return InviteSentResponse(invite=_invite(sent.invite), link=sent.link)


@router.delete("/workspaces/{workspace_id}/invites/{invite_id}", status_code=204)
async def revoke_invite(
    workspace_id: uuid.UUID,
    invite_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspaceStore = Depends(_store),
) -> None:
    try:
        await workspaces.revoke(
            store, school_id=workspace_id, caller=person_of(actor), invite_id=invite_id
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error


@router.delete("/workspaces/{workspace_id}/members/{user_id}", status_code=204)
async def remove_member(
    workspace_id: uuid.UUID,
    user_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspaceStore = Depends(_store),
) -> None:
    try:
        await workspaces.remove(
            store, school_id=workspace_id, caller=person_of(actor), user_id=user_id
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error


@router.get("/invites/{token}", response_model=InvitePreviewResponse)
async def invite_preview(
    token: str,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspaceStore = Depends(_store),
) -> InvitePreviewResponse:
    """What an invitation is for, shown to the signed-in person before they accept it."""
    person_of(actor)
    try:
        found = await workspaces.preview(store, token)
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return InvitePreviewResponse(
        workspace=found.workspace_name,
        invited_by=found.invited_by_name,
        email=found.email,
        status=found.status,
    )


@router.post("/invites/{token}/accept", response_model=InviteAcceptedResponse)
async def accept_invite(
    token: str,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyWorkspaceStore = Depends(_store),
) -> InviteAcceptedResponse:
    try:
        joined = await workspaces.accept(store, token=token, caller=person_of(actor))
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return InviteAcceptedResponse(workspace_id=joined)
