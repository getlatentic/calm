"""The revision conversation: one thread per artefact, append-only turns."""

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class RevisionThread(Base):
    """A revision conversation anchored to one artefact (spans its versions)."""

    __tablename__ = "revision_threads"
    __table_args__ = (
        # RevisionService.get_or_create_thread always filters on both columns.
        # Non-unique for now; the (artefact_type, subject_id) pair is treated
        # as invariant in code and a UNIQUE upgrade is a tracked follow-up.
        # See migration 20260607_index_audit_round1_fk_and_composites.
        Index(
            "ix_revision_threads_type_subject",
            "artefact_type",
            "subject_id",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    revision_thread_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    # lesson_plan (now) | post_class_review_pack | diagnostic (future).
    artefact_type: Mapped[str] = mapped_column(String(64), index=True)
    # The stable artefact key the conversation revises (lesson plan: plan_id).
    subject_id: Mapped[str] = mapped_column(String(64), index=True)
    created_by: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )


class RevisionTurn(Base):
    """One turn: a teacher instruction (+ highlight) and the version it produced."""

    __tablename__ = "revision_turns"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    revision_turn_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    thread_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("revision_threads.id"), index=True
    )
    turn_number: Mapped[int] = mapped_column(Integer)
    instruction: Mapped[str] = mapped_column(Text)
    # Anchor: {step_id?, block_id?, lesson_objective_id?, selected_text}. Null = whole-plan.
    highlight: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    # The version revised (input) and the version produced (output).
    base_version_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    result_version_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # The model's one-line "what changed" + whether the result passed validation.
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    validation_passed: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
