"""Who belongs to a workspace, and what an invitation into one is."""

from __future__ import annotations

from enum import StrEnum


class WorkspaceRole(StrEnum):
    """The owner manages members, invitations and plugins; a teacher teaches its classes."""

    OWNER = "owner"
    TEACHER = "teacher"


def invited_email(raw: str) -> str:
    """An invitation's email as it is matched: trimmed and lower-cased."""
    email = raw.strip().lower()
    local, _, domain = email.partition("@")
    if not local or "." not in domain or " " in email:
        raise ValueError(f"{raw!r} is not an email address")
    return email
