from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.infrastructure.repository import UserRepository
from app.domains.users.models import Teacher


class TeacherAlreadyExistsError(Exception):
    """A teacher with that login code or email already exists."""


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

    async def create_teacher(
        self,
        *,
        db: AsyncSession,
        code: str,
        email: str,
        full_name: str | None,
        role: str = "teacher",
    ) -> Teacher:
        """Onboard a teacher. Their login is the short ``code`` (auth_id = code|<code>)."""
        normalized_code = code.strip()
        auth_id = f"code|{normalized_code}"
        if await self.repository.get_teacher_by_auth_id(db, auth_id) is not None:
            raise TeacherAlreadyExistsError(f"login code '{normalized_code}' is taken")
        return await self.repository.create_teacher(
            db,
            auth_id=auth_id,
            email=email.strip(),
            full_name=(full_name or "").strip() or None,
            role=role,
        )
