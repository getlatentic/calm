"""What the workspace use cases read and write, as the ports their adapters implement."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.domains.school.domain.membership import WorkspaceRole


@dataclass(frozen=True)
class WorkspaceRecord:
    """A workspace one person belongs to, with their role in it."""

    school_id: uuid.UUID
    name: str
    role: WorkspaceRole


@dataclass(frozen=True)
class MemberRecord:
    user_id: uuid.UUID
    name: str
    email: str | None
    role: WorkspaceRole
    joined_at: datetime


@dataclass(frozen=True)
class InviteRecord:
    """An invitation as it is stored: the link's token is never kept, only its hash."""

    invite_id: uuid.UUID
    school_id: uuid.UUID
    email: str
    invited_by_name: str
    created_at: datetime
    expires_at: datetime
    accepted_at: datetime | None
    revoked_at: datetime | None
    emailed: bool


@dataclass(frozen=True)
class NewInvite:
    school_id: uuid.UUID
    email: str
    token_hash: str
    invited_by: uuid.UUID
    expires_at: datetime


@dataclass(frozen=True)
class InviteEmail:
    """What the invitation email says, and where its link goes."""

    to: str
    workspace_name: str
    invited_by_name: str
    link: str
    expires_at: datetime


class WorkspaceReader(Protocol):
    async def workspaces_of(self, user_id: uuid.UUID) -> list[WorkspaceRecord]: ...

    async def workspace_name(self, school_id: uuid.UUID) -> str | None: ...

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None: ...

    async def members(self, school_id: uuid.UUID) -> list[MemberRecord]: ...

    async def invites(self, school_id: uuid.UUID) -> list[InviteRecord]:
        """Every invitation still open: neither accepted nor revoked."""
        ...

    async def invite_by_token(self, token_hash: str) -> InviteRecord | None: ...

    async def invites_sent_since(self, school_id: uuid.UUID, since: datetime) -> int:
        """How many invitations the workspace has made since ``since``, whatever became of them."""
        ...


class WorkspaceStore(WorkspaceReader, Protocol):
    """The writes of one workspace change, committed together."""

    async def add_invite(self, invite: NewInvite) -> InviteRecord: ...

    async def mark_emailed(self, invite_id: uuid.UUID) -> None: ...

    async def revoke_invite(self, invite_id: uuid.UUID, at: datetime) -> None: ...

    async def accept_invite(self, invite_id: uuid.UUID, user_id: uuid.UUID, at: datetime) -> bool:
        """Mark the invitation accepted; False when it was already accepted or revoked."""
        ...

    async def add_member(
        self, school_id: uuid.UUID, user_id: uuid.UUID, role: WorkspaceRole
    ) -> None:
        """Make the person a member, with a class workspace for every class the workspace has."""
        ...

    async def remove_member(self, school_id: uuid.UUID, user_id: uuid.UUID) -> None:
        """Take the person out, with their class workspaces in it."""
        ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


class InviteMailer(Protocol):
    async def send(self, email: InviteEmail) -> bool:
        """Send the invitation; False when it could not be sent, so the owner shares the link."""
        ...
