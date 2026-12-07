from __future__ import annotations

import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.application.access_codes import login_name, new_access_code
from app.domains.users.infrastructure.repository import UserRepository
from app.domains.users.models import User


class UserAlreadyExistsError(Exception):
    """A user with that email already exists."""


class UserApplicationService:
    def __init__(self, repository: UserRepository | None = None) -> None:
        self.repository = repository or UserRepository()

    async def get_user_by_auth_id(
        self,
        *,
        db: AsyncSession,
        auth_id: str,
    ) -> User | None:
        return await self.repository.get_user_by_auth_id(db, auth_id)

    async def list_teaching_staff(self, *, db: AsyncSession) -> list[User]:
        return await self.repository.list_teaching_staff(db)

    async def create_user(
        self,
        *,
        db: AsyncSession,
        email: str,
        full_name: str | None,
        role: str = "teacher",
        access_code_hash: str | None = None,
    ) -> User:
        """Onboard a user who signs in with an access code (its hash given), or with Google."""
        email = email.strip()
        if await self.repository.get_user_by_email(db, email) is not None:
            raise UserAlreadyExistsError(f"an account for {email} is taken")
        try:
            return await self.repository.create_user(
                db,
                auth_id=login_name(email, has_access_code=access_code_hash is not None),
                email=email,
                full_name=(full_name or "").strip() or None,
                role=role,
                access_code_hash=access_code_hash,
            )
        except IntegrityError as exc:
            # A concurrent onboard took the same email between the check and the insert.
            await db.rollback()
            raise UserAlreadyExistsError(f"an account for {email} is taken") from exc

    async def issue_access_code(self, *, db: AsyncSession, user_id: uuid.UUID) -> str | None:
        """Give the user a new access code, which replaces any old one; returned only here.

        None when there is no such user.
        """
        user = await db.get(User, user_id)
        if user is None:
            return None
        issued = new_access_code()
        user.access_code_hash = issued.hash
        await db.commit()
        return issued.code
