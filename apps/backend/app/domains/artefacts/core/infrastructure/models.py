from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

ARTEFACT_TYPE_DB_COLUMN_NAME = "artefact_kind"


class ArtefactPlan(Base):
    __tablename__ = "artefact_plans"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    artefact_plan_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    artefact_type: Mapped[str] = mapped_column(
        ARTEFACT_TYPE_DB_COLUMN_NAME,
        String(64),
        index=True,
    )
    scope: Mapped[str] = mapped_column(String(32), index=True)
    plan_version_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("plan_versions.version_id"), index=True
    )
    student_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    parent_artefact_plan_id: Mapped[str | None] = mapped_column(
        String(64), index=True, nullable=True
    )
    experiment_condition_run_id: Mapped[str | None] = mapped_column(
        String(64),
        index=True,
        nullable=True,
    )
    plan_json: Mapped[dict] = mapped_column(JSONB)
    learner_state_snapshot_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    status: Mapped[str] = mapped_column(String(16), default="draft", server_default=text("'draft'"))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: datetime.now(timezone.utc), server_default=text("now()")
    )


class Artefact(Base):
    __tablename__ = "artefacts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    artefact_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    artefact_type: Mapped[str] = mapped_column(
        ARTEFACT_TYPE_DB_COLUMN_NAME,
        String(64),
        index=True,
    )
    scope: Mapped[str] = mapped_column(String(32), index=True)
    source_artefact_plan_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    parent_artefact_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    experiment_condition_run_id: Mapped[str | None] = mapped_column(
        String(64),
        index=True,
        nullable=True,
    )
    plan_version_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("plan_versions.version_id"), index=True
    )
    student_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    manifest_json: Mapped[dict] = mapped_column(JSONB)
    artefact_refs: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    orphaned: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    # Teacher approval gate for auto-generated learner packs: a per-student pack is
    # "pending" until a teacher approves it, and only approved packs are shown to
    # the student. Defaults to "approved" so existing/non-student artefacts stay
    # visible.
    review_status: Mapped[str] = mapped_column(
        String(16), default="approved", server_default=text("'approved'"), index=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: datetime.now(timezone.utc), server_default=text("now()")
    )
