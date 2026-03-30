"""Term class subject, scheme of work, lesson period, and lesson delivery models."""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.domains.curriculum.models.curriculum import CurriculumSubtopic
    from app.domains.school.models.structure import Course


class TermClassSubject(Base):
    """Subject offered in a class for a specific term (was schemes_of_work)."""
    __tablename__ = "term_class_subjects"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("courses_curriculum.id"), index=True
    )
    term: Mapped[str] = mapped_column(String(32))
    year: Mapped[str] = mapped_column(String(32))

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    weeks: Mapped[list["SchemeOfWork"]] = relationship(
        "SchemeOfWork", back_populates="term_class_subject",
        order_by="SchemeOfWork.week_number",
    )
    course: Mapped["Course"] = relationship("Course", back_populates="term_class_subjects")


class SchemeOfWork(Base):
    """A week's entry in the scheme of work (was syllabus_weeks)."""
    __tablename__ = "scheme_of_work"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    term_class_subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("term_class_subjects.id"), index=True
    )
    week_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(255))
    objectives: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    term_class_subject: Mapped["TermClassSubject"] = relationship(
        "TermClassSubject", back_populates="weeks"
    )
    lesson_periods: Mapped[list["LessonPeriod"]] = relationship(
        "LessonPeriod", back_populates="scheme_of_work",
        order_by="LessonPeriod.period_number",
    )


class LessonPeriod(Base):
    """One lesson period slot within a week (was syllabus_days)."""
    __tablename__ = "lesson_periods"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scheme_of_work_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("scheme_of_work.id"), index=True
    )
    period_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    subtopic_id: Mapped[str | None] = mapped_column(
        String(200), ForeignKey("curriculum_subtopics.subtopic_id"), nullable=True
    )

    scheme_of_work: Mapped["SchemeOfWork"] = relationship(
        "SchemeOfWork", back_populates="lesson_periods"
    )
    subtopic: Mapped["CurriculumSubtopic | None"] = relationship(
        "CurriculumSubtopic", lazy="joined",
    )


class LessonDelivery(Base):
    """The actual taught event for a lesson period."""
    __tablename__ = "lesson_deliveries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("teacher_workspaces.id"), index=True
    )
    syllabus_day_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lesson_periods.id"), index=True
    )
    date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="planned")
    lesson_period_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lesson_periods.id"), nullable=True
    )
    plan_version_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("plan_versions.version_id"), nullable=True
    )
    teacher_workspace_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("teacher_workspaces.id"), nullable=True
    )
    delivered_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )
