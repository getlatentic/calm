"""Learner-state persistence models."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class SubtopicMasteryState(Base):
    __tablename__ = "subtopic_mastery_states"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("student_profiles.student_id"),
    )
    subtopic_id: Mapped[str] = mapped_column(
        String(200),
        ForeignKey("curriculum_subtopics.subtopic_id"),
    )
    plan_version_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("plan_versions.version_id"),
    )
    mastery_score: Mapped[float] = mapped_column(Float)
    policy: Mapped[str] = mapped_column(String(32))
    diagnosed_misconceptions: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    item_count: Mapped[int] = mapped_column(Integer)
    computed_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
