from __future__ import annotations

import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.models import User
from app.shared.paging import PageRequest, fetch_page
from app.shared.roles import ROLE_ADMIN, ROLE_TEACHER


class UserRepository:
    async def get_user_by_auth_id(
        self,
        db: AsyncSession,
        auth_id: str,
    ) -> User | None:
        result = await db.execute(select(User).where(User.auth_id == auth_id))
        return result.scalars().first()

    async def get_user_by_email(self, db: AsyncSession, email: str) -> User | None:
        result = await db.execute(select(User).where(User.email == email))
        return result.scalars().first()

    async def get_user_by_access_code_hash(self, db: AsyncSession, code_hash: str) -> User | None:
        result = await db.execute(select(User).where(User.access_code_hash == code_hash))
        return result.scalars().first()

    async def list_teaching_staff(self, db: AsyncSession) -> list[User]:
        """The users who can be given a class to teach, teachers and admins, by name."""
        result = await db.execute(
            select(User)
            .where(User.role.in_((ROLE_TEACHER, ROLE_ADMIN)))
            .order_by(User.full_name.asc(), User.email.asc(), User.id.asc())
        )
        return list(result.scalars().all())

    async def page_of_users(
        self,
        db: AsyncSession,
        *,
        role: str | None,
        user_ids: set[uuid.UUID] | None,
        request: PageRequest,
    ) -> tuple[list[User], int]:
        """One page of users by name, narrowed to a role and to some users; and the total."""
        statement = select(User).order_by(User.full_name.asc(), User.email.asc(), User.id.asc())
        if role:
            statement = statement.where(User.role == role)
        if user_ids is not None:
            statement = statement.where(User.id.in_(user_ids))
        rows, total = await fetch_page(db, statement, request)
        return [user for (user,) in rows], total

    async def create_user(
        self,
        db: AsyncSession,
        *,
        auth_id: str,
        email: str,
        full_name: str | None,
        role: str,
        access_code_hash: str | None = None,
    ) -> User:
        user = User(
            auth_id=auth_id,
            email=email,
            full_name=full_name,
            role=role,
            access_code_hash=access_code_hash,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user

    async def delete_user(self, db: AsyncSession, user_id: uuid.UUID) -> None:
        """Delete a user row — onboarding compensation when a later step fails."""
        await db.execute(delete(User).where(User.id == user_id))
        await db.commit()
