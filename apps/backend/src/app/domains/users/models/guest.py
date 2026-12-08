"""Guest teachers: accounts anyone can open without signing up, and the model work they ask for."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.coltypes import UUID


class GuestTeacher(Base):
    """A teacher account opened from the guest link, and the address it was opened from."""

    __tablename__ = "guest_teachers"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # SHA-256 of the address, so the table alone says nothing about who visited.
    address_hash: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)


class GuestAsk(Base):
    """One piece of model work a guest asked for: a chat message, a plan, a material."""

    __tablename__ = "guest_asks"
    __table_args__ = (Index("ix_guest_asks_user_id_created_at", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("guest_teachers.user_id", ondelete="CASCADE")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)
