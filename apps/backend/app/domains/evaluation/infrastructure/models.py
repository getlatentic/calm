from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, Text, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class EvaluationRater(Base):
    __tablename__ = "evaluation_raters"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    rater_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )


class EvaluationRating(Base):
    __tablename__ = "evaluation_ratings"
    __table_args__ = (
        UniqueConstraint(
            "evaluation_packet_db_id",
            "rater_db_id",
            name="uq_evaluation_ratings_packet_rater",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    rating_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    evaluation_packet_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("evaluation_packets.id"),
        index=True,
    )
    rater_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("evaluation_raters.id"),
        index=True,
    )
    hypothesis: Mapped[str] = mapped_column(String(8), index=True)
    overall_score: Mapped[float] = mapped_column(Float)
    rubric_scores_json: Mapped[dict] = mapped_column(JSONB)
    section_scores_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    diagnostic_scores_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    notes_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    archived_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
