"""The replay-log table: one row per recorded LLM generation call."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Float, Identity, String, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class GenerationEvent(Base):
    """A single recorded LLM generation (one DSPy LM call).

    Persisted so offline generation can be replayed during the presentation
    (cutting live latency) and used as additional research data. Populated
    cross-cuttingly by ``GenerationReplayRecorder``; app code adds the surrounding
    context (which lesson plan / student / objective / experiment condition) via
    ``replay_context(...)``.
    """

    __tablename__ = "generation_events"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    # Monotonic global ordering, so a replay plays back in the order it happened.
    seq: Mapped[int] = mapped_column(BigInteger, Identity(), index=True)
    # lesson_plan | diagnostic | personalise_section | experiment_condition | lm_call.
    kind: Mapped[str] = mapped_column(String(64), default="lm_call", index=True)
    model: Mapped[str] = mapped_column(String(200))
    # Groups the calls of one replayable run (plan_version_id / artefact_plan_id /
    # experiment condition-run id). Null when no context was set.
    correlation_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    # Free-form tags set by the app (plan_version_id, student_id, lesson_objective_id,
    # condition_code, ...). Drives grouping/labelling in the replay UI.
    context: Mapped[dict] = mapped_column(JSONB, default=dict)
    # The LM request: {messages: [...], prompt?: str, params?: {...}} (JSON-safe).
    request: Mapped[dict] = mapped_column(JSONB, default=dict)
    # The LM response: {completions: [...]} or {error: str} (JSON-safe).
    response: Mapped[dict] = mapped_column(JSONB, default=dict)
    duration_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    token_usage: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
