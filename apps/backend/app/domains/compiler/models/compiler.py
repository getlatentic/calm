"""Compiler job and tutoring pack models."""
import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CompilerJob(Base):
    __tablename__ = "compiler_jobs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    plan_version_id: Mapped[str] = mapped_column(
        String(64), index=True
    )
    status: Mapped[str] = mapped_column(
        String(16), default="queued", server_default=text("'queued'")
    )
    job_type: Mapped[str] = mapped_column(
        String(32), default="generic", server_default=text("'generic'")
    )
    attempts: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    student_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    program_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    batch_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    pack_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    run_metadata: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )


class TutoringPack(Base):
    __tablename__ = "tutoring_packs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pack_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    plan_version_id: Mapped[str] = mapped_column(
        String(64), index=True
    )
    student_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    program_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    manifest_json: Mapped[dict] = mapped_column(JSONB)
    artifact_refs: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )
