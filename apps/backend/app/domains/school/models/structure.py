"""Structural school models (Classes, Courses)."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.domains.school.models.core import GradeLevel, Subject

if TYPE_CHECKING:
    from app.domains.curriculum.models.syllabus import TermClassSubject


class Class(Base):
    """A specific group/arm of students (e.g., SS1A)."""
    __tablename__ = "classes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(32), index=True)  # "SS1A"
    grade_level_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("grade_levels.id"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    # Relationships
    grade_level: Mapped["GradeLevel"] = relationship("GradeLevel")


class Course(Base):
    """
    The distinct curriculum unit: Subject + Grade Level.
    Example: "SS1 Mathematics".
    """
    __tablename__ = "courses_curriculum"  # Renamed to avoid alias conflict during migration

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(128))  # "SS1 Mathematics"
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subjects.id"), index=True
    )
    grade_level_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("grade_levels.id"), index=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    # Relationships
    subject: Mapped["Subject"] = relationship("Subject")
    grade_level: Mapped["GradeLevel"] = relationship("GradeLevel")
    term_class_subjects: Mapped[list["TermClassSubject"]] = relationship(
        "TermClassSubject", back_populates="course"
    )
