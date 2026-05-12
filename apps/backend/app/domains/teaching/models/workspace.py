"""Teaching workspace model."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.shared.time import utc_now

if TYPE_CHECKING:
    from app.domains.school.models.subject_offerings import TermClassSubject
    from app.domains.users.models.teacher import Teacher


class TeacherWorkspace(Base):
    """Intersection of teacher identity and a class-term subject offering."""

    __tablename__ = "teacher_workspaces"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("teachers.id"),
        index=True,
    )
    term_class_subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("term_class_subjects.id"),
        index=True,
    )
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    settings: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )

    teacher: Mapped["Teacher"] = relationship("Teacher", back_populates="workspaces")
    term_class_subject: Mapped["TermClassSubject"] = relationship("TermClassSubject")
