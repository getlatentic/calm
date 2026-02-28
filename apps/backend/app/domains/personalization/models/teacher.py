"""Teacher and Course models."""
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Teacher(Base):
    __tablename__ = "teachers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    auth_id: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    full_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    preferences: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    workspaces: Mapped[list["TeacherWorkspace"]] = relationship("TeacherWorkspace", back_populates="teacher")


class TeacherWorkspace(Base):
    """
    The Workspace: Intersection of Teacher + Course (Curriculum) + Class.
    Was previously 'Course'.
    """
    __tablename__ = "teacher_workspaces"  # Renamed from 'courses'

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("teachers.id"), index=True
    )
    
    
    # New Foreign Keys
    course_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("courses_curriculum.id"), index=True, nullable=True
    )
    term: Mapped[str] = mapped_column(String(64), nullable=True) # e.g. "1st Term"
    # class_id removed as Workspace is now Course-level

    # Deprecated fields (kept nullable for migration safety if needed, or remove now if clean slate)
    # We will remove them now as we are doing a structural refactor.
    
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    settings: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, server_default=text("now()")
    )

    teacher: Mapped["Teacher"] = relationship("Teacher", back_populates="workspaces")
    course: Mapped["Course"] = relationship("Course")
