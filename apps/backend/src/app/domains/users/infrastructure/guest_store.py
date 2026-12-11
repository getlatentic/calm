"""Guest teachers and their asks, in MySQL."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.models import GuestAsk, GuestTeacher


class SqlAlchemyGuestStore:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def guests_since(self, since: datetime, *, address_hash: str | None = None) -> int:
        query = (
            select(func.count()).select_from(GuestTeacher).where(GuestTeacher.created_at > since)
        )
        if address_hash is not None:
            query = query.where(GuestTeacher.address_hash == address_hash)
        return (await self._db.execute(query)).scalar_one()

    def add_guest(self, *, user_id: uuid.UUID, address_hash: str, now: datetime) -> None:
        self._db.add(GuestTeacher(user_id=user_id, address_hash=address_hash, created_at=now))

    async def opened_at(self, user_id: uuid.UUID) -> datetime | None:
        found = await self._db.execute(
            select(GuestTeacher.created_at).where(GuestTeacher.user_id == user_id)
        )
        return found.scalar_one_or_none()

    async def lock_guest(self, user_id: uuid.UUID) -> bool:
        found = await self._db.execute(
            select(GuestTeacher.user_id).where(GuestTeacher.user_id == user_id).with_for_update()
        )
        return found.first() is not None

    async def asks_since(self, since: datetime, *, user_id: uuid.UUID | None = None) -> int:
        query = select(func.count()).select_from(GuestAsk).where(GuestAsk.created_at > since)
        if user_id is not None:
            query = query.where(GuestAsk.user_id == user_id)
        return (await self._db.execute(query)).scalar_one()

    def add_ask(self, *, user_id: uuid.UUID, now: datetime) -> None:
        self._db.add(GuestAsk(user_id=user_id, created_at=now))

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
