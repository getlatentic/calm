"""Curriculum and session models."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.shared.time import utc_now


class CurriculumTopic(Base):
    __tablename__ = "curriculum_topics"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    topic_key: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    subject: Mapped[str] = mapped_column(String(128), index=True)
    track: Mapped[str] = mapped_column(String(64), index=True)
    grade: Mapped[str] = mapped_column(String(32), index=True)
    term: Mapped[str] = mapped_column(String(32), index=True)
    week: Mapped[int] = mapped_column(Integer, index=True)
    topic: Mapped[str] = mapped_column(String(256))
    general_objectives: Mapped[list] = mapped_column(JSONB)
    theme_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("curriculum_themes.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )

    subtopics: Mapped[list["CurriculumSubtopic"]] = relationship(
        "CurriculumSubtopic", back_populates="topic", cascade="all, delete-orphan"
    )
    sessions: Mapped[list["ClassSession"]] = relationship(
        "ClassSession", back_populates="topic", cascade="all, delete-orphan"
    )


class CurriculumSubtopic(Base):
    __tablename__ = "curriculum_subtopics"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    subtopic_id: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    topic_key: Mapped[str] = mapped_column(
        String(128), ForeignKey("curriculum_topics.topic_key"), index=True
    )
    title: Mapped[str] = mapped_column(String(256))
    performance_objectives: Mapped[list] = mapped_column(JSONB)
    teacher_activities: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    student_activities: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    teaching_learning_materials: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    evaluation_guide: Mapped[list | None] = mapped_column(JSONB, nullable=True)

    topic: Mapped[CurriculumTopic] = relationship("CurriculumTopic", back_populates="subtopics")


class ClassSession(Base):
    __tablename__ = "class_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    topic_key: Mapped[str] = mapped_column(
        String(128), ForeignKey("curriculum_topics.topic_key"), index=True
    )
    subtopic_id: Mapped[str] = mapped_column(
        String(200), ForeignKey("curriculum_subtopics.subtopic_id"), index=True
    )
    subject: Mapped[str] = mapped_column(String(128), index=True)
    track: Mapped[str] = mapped_column(String(64), index=True)
    grade: Mapped[str] = mapped_column(String(32), index=True)
    term: Mapped[str] = mapped_column(String(32), index=True)
    week: Mapped[int] = mapped_column(Integer, index=True)
    day_index: Mapped[int] = mapped_column(Integer)
    sequence_in_topic: Mapped[int] = mapped_column(Integer)
    duration_minutes: Mapped[int] = mapped_column(Integer)
    session_objectives: Mapped[list] = mapped_column(JSONB)

    topic: Mapped[CurriculumTopic] = relationship("CurriculumTopic", back_populates="sessions")


class ReferenceMaterial(Base):
    __tablename__ = "reference_materials"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    type: Mapped[str] = mapped_column(String(64))
    title: Mapped[str] = mapped_column(String(256))
    subject: Mapped[str] = mapped_column(String(128), index=True)
    track: Mapped[str] = mapped_column(String(64), index=True)
    grade: Mapped[str] = mapped_column(String(32), index=True)
    license: Mapped[str] = mapped_column(String(64))
    topics: Mapped[list] = mapped_column(JSONB)
    chunk_refs: Mapped[list] = mapped_column(JSONB)
