"""Where the current specification of each kind of material is read from."""

from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactType


class MaterialSpecifications(Protocol):
    """The stored specifications; the highest revision of a kind is its current one."""

    async def current(self, db: AsyncSession, kind: ArtefactType) -> MaterialSpecification: ...

    async def revision(
        self, db: AsyncSession, kind: ArtefactType, revision: int
    ) -> MaterialSpecification: ...

    async def all_current(self, db: AsyncSession) -> list[MaterialSpecification]: ...

    async def history(
        self, db: AsyncSession, kind: ArtefactType
    ) -> list[MaterialSpecification]: ...

    async def add_revision(
        self, db: AsyncSession, specification: MaterialSpecification, created_by: str | None
    ) -> MaterialSpecification:
        """Store ``specification`` as the kind's next revision; its own number is ignored."""
        ...
