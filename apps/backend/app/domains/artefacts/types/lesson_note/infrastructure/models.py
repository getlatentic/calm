"""Lesson-note artefact persistence model."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class LessonNote(Base):
    __tablename__ = "lesson_notes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    subtopic_id: Mapped[str] = mapped_column(
        String(200),
        ForeignKey("curriculum_subtopics.subtopic_id"),
    )
    plan_version_id: Mapped[str | None] = mapped_column(
        String(64),
        ForeignKey("plan_versions.version_id"),
        nullable=True,
    )
    content_markdown: Mapped[str] = mapped_column(Text)
    provenance: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    teacher_additions: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
        server_default=text("now()"),
    )


__all__ = ["LessonNote"]
