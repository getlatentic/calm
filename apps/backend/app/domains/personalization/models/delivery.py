"""Delivery domain models (Lessons, Plans, Assessments)."""
import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Lesson(Base):
    """
    An instance of a class session.
    Represents: "Teacher taught Week 1 Day 1 content to Class A on [Date]".
    """
    __tablename__ = "lessons"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    # Context
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("teacher_workspaces.id"), index=True
    )
    syllabus_day_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("syllabus_days.id"), index=True
    )
    
    date: Mapped[date] = mapped_column(Date, nullable=True)  # Planned or Actual date
    status: Mapped[str] = mapped_column(String(32), default="planned")  # planned, delivered, skipped
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    # Relationship to content
    lesson_plan: Mapped["DeliveryLessonPlan"] = relationship("DeliveryLessonPlan", back_populates="lesson", uselist=False)


class DeliveryLessonPlan(Base):
    """
    The generic content generated for a lesson (Slides, Exercises).
    Shared by all students in the class.
    """
    __tablename__ = "delivery_lesson_plans"
    
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lesson_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lessons.id"), unique=True
    )
    
    # The generated content
    content_json: Mapped[dict] = mapped_column(JSONB)
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    lesson: Mapped["Lesson"] = relationship("Lesson", back_populates="lesson_plan")


class PersonalizedContent(Base):
    """
    Student-specific adaptation of a Lesson Plan.
    """
    __tablename__ = "personalized_content"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lesson_plan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("delivery_lesson_plans.id"), index=True
    )
    student_id: Mapped[str] = mapped_column(String(64), index=True)  # Assuming StudentProfile uses string ID
    
    content_json: Mapped[dict] = mapped_column(JSONB)
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )


class Assessment(Base):
    """
    Tracking student mastery of a lesson/topic.
    """
    __tablename__ = "assessments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id: Mapped[str] = mapped_column(String(64), index=True)
    lesson_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lessons.id"), index=True
    )
    
    score: Mapped[float] = mapped_column(Float)  # 0.0 to 100.0
    mastery_level: Mapped[str] = mapped_column(String(32))  # Beginner, Competent, Master
    struggle_map: Mapped[dict | None] = mapped_column(JSONB, nullable=True)  # {"topic_x": "failed"}
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )
