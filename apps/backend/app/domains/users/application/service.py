from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.infrastructure.repository import UserRepository
from app.domains.users.models import Teacher


class UserApplicationService:
    def __init__(self, repository: UserRepository | None = None) -> None:
        self.repository = repository or UserRepository()

    async def get_teacher_by_auth_id(
        self,
        *,
        db: AsyncSession,
        auth_id: str,
    ) -> Teacher | None:
        return await self.repository.get_teacher_by_auth_id(db, auth_id)

    async def list_teachers(
        self,
        *,
        db: AsyncSession,
    ) -> list[Teacher]:
        return await self.repository.list_teachers(db)
