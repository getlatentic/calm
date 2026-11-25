"""Public self-study: anonymous guests, their sessions on a lesson, and what they asked."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.coltypes import JSON


class SelfStudyGuest(Base):
    __tablename__ = "self_study_guests"

    guest_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    # SHA-256 of the guest's token: the browser keeps the token, the table only its hash.
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    # SHA-256 of the address the guest came from, so a burst of new guests can be slowed.
    address_hash: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)


class SelfStudySession(Base):
    __tablename__ = "self_study_sessions"

    session_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    guest_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("self_study_guests.guest_id", ondelete="CASCADE"), index=True
    )
    plan_version_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("plan_versions.version_id"), index=True
    )
    status: Mapped[str] = mapped_column(String(16))
    # Multiple choice from the class test, or open classwork the learner marks.
    check_kind: Mapped[str] = mapped_column(String(16))
    # The quick check's questions, in the order they are asked.
    item_ids: Mapped[list[str]] = mapped_column(JSON)
    # The marked answers as the learner-state builder reads them.
    results: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    bands: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    questions_correct: Mapped[int | None] = mapped_column(Integer, nullable=True)
    questions_total: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sections_total: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # The note's steps as they are written; the full manifest replaces them when done.
    steps: Mapped[list[dict]] = mapped_column(JSON)
    manifest: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    sections_read: Mapped[int] = mapped_column(Integer, default=0)
    failure: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime)


class SelfStudyQuestion(Base):
    __tablename__ = "self_study_questions"

    question_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    session_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("self_study_sessions.session_id", ondelete="CASCADE"), index=True
    )
    step_id: Mapped[str] = mapped_column(String(64))
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
    refused: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime, index=True)
