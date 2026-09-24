"""The teacher's two decisions on a material: approve it, or revise it with feedback."""

from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.service import RevisionRecord


class Approver(Protocol):
    """Approves a material at the version the teacher saw, and keeps the approval."""

    async def approve(
        self,
        db: AsyncSession,
        *,
        material_id: str,
        expected_version: int | None,
        approved_by: str | None,
    ) -> None: ...


class ClassTestRelease(Protocol):
    """Sends a class test to its students."""

    async def release(
        self, db: AsyncSession, *, plan_version_id: str, released_by: str
    ) -> None: ...


class Revisions(Protocol):
    """The revision conversation, addressed by a stored type and the subject it revises."""

    async def revise(
        self,
        db: AsyncSession,
        *,
        stored_type: str,
        subject_id: str,
        feedback: str,
        requested_by: str | None,
    ) -> RevisionRecord: ...

    async def history(
        self, db: AsyncSession, *, stored_type: str, subject_id: str
    ) -> list[RevisionRecord]: ...
