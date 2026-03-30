"""Personalization models."""
import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PersonalizationProgram(Base):
    """Personalization program IR (was tutoring_programs)."""
    __tablename__ = "personalization_programs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    program_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    student_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id"), index=True
    )
    plan_version_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("plan_versions.version_id"), index=True
    )
    program_ir_json: Mapped[dict] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(
        String(16), default="draft", server_default=text("'draft'")
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )
