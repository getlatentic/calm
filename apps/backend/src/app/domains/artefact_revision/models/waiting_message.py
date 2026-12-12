"""A message a desk took for a chat's agent that has not begun, kept across a restart."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Integer, String, Text
from sqlalchemy import text as sql_text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.coltypes import JSON
from app.shared.time import utc_now


class ChatWaitingMessage(Base):
    __tablename__ = "chat_waiting_messages"

    #: The order the desk took its messages in.
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    #: The desk that took it: each desk resumes only its own.
    desk: Mapped[str] = mapped_column(String(32), index=True)
    content_id: Mapped[str] = mapped_column(String(64))
    chat_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    text: Mapped[str] = mapped_column(Text)
    highlight: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    requested_by: Mapped[str | None] = mapped_column(String(200), nullable=True)
    base_version: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=sql_text("now()")
    )
