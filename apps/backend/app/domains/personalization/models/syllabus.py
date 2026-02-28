"""Syllabus and Curriculum Content models."""
import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class SchemeOfWork(Base):
    """The full curriculum plan for a Course for a specific Term."""
    __tablename__ = "schemes_of_work"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("courses_curriculum.id"), index=True
    )
    term: Mapped[str] = mapped_column(String(32))  # "1st Term"
    year: Mapped[str] = mapped_column(String(32))  # "2024/2025" or just "2024"
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    # Relationships
    weeks: Mapped[list["SyllabusWeek"]] = relationship("SyllabusWeek", back_populates="scheme", order_by="SyllabusWeek.week_number")
    course: Mapped["Course"] = relationship("Course")
    course: Mapped["Course"] = relationship("Course", back_populates="schemes")


class SyllabusWeek(Base):
    """A week's worth of content within a Scheme."""
    __tablename__ = "syllabus_weeks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("schemes_of_work.id"), index=True
    )
    week_number: Mapped[int] = mapped_column(Integer)
    topic: Mapped[str] = mapped_column(String(255))
    objectives: Mapped[dict | None] = mapped_column(JSONB, nullable=True)  # List of strings
    
    scheme: Mapped["SchemeOfWork"] = relationship("SchemeOfWork", back_populates="weeks")
    days: Mapped[list["SyllabusDay"]] = relationship("SyllabusDay", back_populates="week", order_by="SyllabusDay.day_number")


class SyllabusDay(Base):
    """Daily sub-division of a week's topic."""
    __tablename__ = "syllabus_days"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    week_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("syllabus_weeks.id"), index=True
    )
    day_number: Mapped[int] = mapped_column(Integer)
    sub_topic: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    week: Mapped["SyllabusWeek"] = relationship("SyllabusWeek", back_populates="days")
