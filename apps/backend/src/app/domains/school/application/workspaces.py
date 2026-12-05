"""A workspace's members and the invitations into it.

The owner invites people by email, and each invitation is a link only the person signed in
with that email can accept. Accepting makes them a teacher of every class in the workspace.
Only the owner changes who belongs; a member only sees who does.
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from app.config import CONFIG
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.workspace_ports import (
    InviteEmail,
    InviteMailer,
    InviteRecord,
    MemberRecord,
    NewInvite,
    WorkspaceReader,
    WorkspaceStore,
)
from app.domains.school.domain.membership import WorkspaceRole, invited_email
from app.shared.time import utc_now


@dataclass(frozen=True)
class Person:
    """Who is calling: their user id, name and the email they signed in with."""

    user_id: uuid.UUID
    name: str
    email: str | None


@dataclass(frozen=True)
class WorkspaceView:
    name: str
    role: WorkspaceRole
    members: list[MemberRecord]
    #: Open invitations, shown to the owner only.
    invites: list[InviteRecord]


@dataclass(frozen=True)
class InviteSent:
    invite: InviteRecord
    #: The link to share; it is shown once, since only its hash is kept.
    link: str


@dataclass(frozen=True)
class InvitePreview:
    workspace_name: str
    invited_by_name: str
    email: str
    status: str


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def invite_status(invite: InviteRecord, now: datetime) -> str:
    if invite.accepted_at is not None:
        return "accepted"
    if invite.revoked_at is not None:
        return "revoked"
    return "expired" if invite.expires_at <= now else "pending"


async def _role(reader: WorkspaceReader, school_id: uuid.UUID, caller: Person) -> WorkspaceRole:
    role = await reader.role_of(school_id, caller.user_id)
    if role is None:
        raise SchoolApplicationError(404, "workspace_not_found")
    return role


async def _owner(reader: WorkspaceReader, school_id: uuid.UUID, caller: Person) -> None:
    if await _role(reader, school_id, caller) is not WorkspaceRole.OWNER:
        raise SchoolApplicationError(403, "only the workspace's owner can do this")


async def view_workspace(
    reader: WorkspaceReader, school_id: uuid.UUID, caller: Person
) -> WorkspaceView:
    """The workspace as a member sees it; its open invitations only for the owner."""
    role = await _role(reader, school_id, caller)
    name = await reader.workspace_name(school_id) or ""
    owner = role is WorkspaceRole.OWNER
    invites = await reader.invites(school_id) if owner else []
    return WorkspaceView(name, role, await reader.members(school_id), invites)


async def invite(
    store: WorkspaceStore,
    mailer: InviteMailer,
    *,
    school_id: uuid.UUID,
    caller: Person,
    email: str,
    link_base: str,
) -> InviteSent:
    """Invite ``email`` into the workspace, email them the link, and answer the link."""
    await _owner(store, school_id, caller)
    try:
        address = invited_email(email)
    except ValueError as error:
        raise SchoolApplicationError(422, str(error)) from error
    await _refuse_a_second_invite(store, school_id, address)
    if await store.invites_sent_since(school_id, utc_now() - timedelta(days=1)) >= (
        CONFIG.invites.most_per_day
    ):
        raise SchoolApplicationError(
            429, "this workspace has sent as many invitations as it may in a day: try tomorrow"
        )
    token = secrets.token_urlsafe(32)
    record = await store.add_invite(
        NewInvite(
            school_id=school_id,
            email=address,
            token_hash=token_hash(token),
            invited_by=caller.user_id,
            expires_at=utc_now() + timedelta(days=CONFIG.invites.days),
        )
    )
    await store.commit()
    link = f"{link_base.rstrip('/')}/invites/{token}"
    emailed = await _email(mailer, store, record, link)
    return InviteSent(replace(record, emailed=True) if emailed else record, link)


async def _refuse_a_second_invite(
    reader: WorkspaceReader, school_id: uuid.UUID, address: str
) -> None:
    if any(member.email == address for member in await reader.members(school_id)):
        raise SchoolApplicationError(409, f"{address} is already in this workspace")
    now = utc_now()
    for open_invite in await reader.invites(school_id):
        if open_invite.email == address and invite_status(open_invite, now) == "pending":
            raise SchoolApplicationError(
                409, f"{address} is already invited: revoke that invitation to send a new one"
            )


async def _email(
    mailer: InviteMailer, store: WorkspaceStore, record: InviteRecord, link: str
) -> bool:
    name = await store.workspace_name(record.school_id) or "a workspace"
    sent = await mailer.send(
        InviteEmail(record.email, name, record.invited_by_name, link, record.expires_at)
    )
    if sent:
        await store.mark_emailed(record.invite_id)
        await store.commit()
    return sent


async def revoke(
    store: WorkspaceStore, *, school_id: uuid.UUID, caller: Person, invite_id: uuid.UUID
) -> None:
    await _owner(store, school_id, caller)
    if not any(i.invite_id == invite_id for i in await store.invites(school_id)):
        raise SchoolApplicationError(404, "invite_not_found")
    await store.revoke_invite(invite_id, utc_now())
    await store.commit()


async def remove(
    store: WorkspaceStore, *, school_id: uuid.UUID, caller: Person, user_id: uuid.UUID
) -> None:
    """Take a teacher out of the workspace; the owner stays."""
    await _owner(store, school_id, caller)
    role = await store.role_of(school_id, user_id)
    if role is None:
        raise SchoolApplicationError(404, "member_not_found")
    if role is WorkspaceRole.OWNER:
        raise SchoolApplicationError(409, "the owner stays in their workspace")
    await store.remove_member(school_id, user_id)
    await store.commit()


async def preview(reader: WorkspaceReader, token: str) -> InvitePreview:
    """What an invitation link is for, before anyone accepts it."""
    found = await reader.invite_by_token(token_hash(token))
    if found is None:
        raise SchoolApplicationError(404, "invite_not_found")
    name = await reader.workspace_name(found.school_id) or ""
    return InvitePreview(name, found.invited_by_name, found.email, invite_status(found, utc_now()))


async def accept(store: WorkspaceStore, *, token: str, caller: Person) -> uuid.UUID:
    """Join the workspace an invitation is for. Answers the workspace's id."""
    found = await store.invite_by_token(token_hash(token))
    if found is None:
        raise SchoolApplicationError(404, "invite_not_found")
    status = invite_status(found, utc_now())
    if status != "pending":
        raise SchoolApplicationError(410, f"this invitation is {status}")
    if (caller.email or "").strip().lower() != found.email:
        raise SchoolApplicationError(
            403, f"this invitation is for {found.email}: sign in with that Google account"
        )
    if not await store.accept_invite(found.invite_id, caller.user_id, utc_now()):
        await store.rollback()
        raise SchoolApplicationError(410, "this invitation is no longer open")
    if await store.role_of(found.school_id, caller.user_id) is None:
        await store.add_member(found.school_id, caller.user_id, WorkspaceRole.TEACHER)
    await store.commit()
    return found.school_id
