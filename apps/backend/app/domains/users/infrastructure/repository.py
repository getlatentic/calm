from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.models import Teacher


class UserRepository:
    async def get_teacher_by_auth_id(
        self,
        db: AsyncSession,
        auth_id: str,
    ) -> Teacher | None:
        result = await db.execute(select(Teacher).where(Teacher.auth_id == auth_id))
        return result.scalars().first()

    async def list_teachers(self, db: AsyncSession) -> list[Teacher]:
        result = await db.execute(
            select(Teacher).order_by(Teacher.full_name.asc(), Teacher.email.asc())
        )
        return list(result.scalars().all())

    async def create_teacher(
        self,
        db: AsyncSession,
        *,
        auth_id: str,
        email: str,
        full_name: str | None,
        role: str,
    ) -> Teacher:
        teacher = Teacher(auth_id=auth_id, email=email, full_name=full_name, role=role)
        db.add(teacher)
        await db.commit()
        await db.refresh(teacher)
        return teacher
