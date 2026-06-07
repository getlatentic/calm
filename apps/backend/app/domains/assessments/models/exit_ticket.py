"""Exit-ticket submission model for learner-state evidence."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, String, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class ExitTicketSubmission(Base):
    """Exit ticket submission record (was diagnostic_results)."""

    __tablename__ = "exit_ticket_submissions"
    __table_args__ = (
        # Hot read path: latest_diagnostic_for_learner and the
        # DISTINCT ON (student_id) ... ORDER BY student_id, created_at DESC
        # batch in experiments/infrastructure/repository.py. See migration
        # 20260607_index_audit_round1_fk_and_composites.
        Index(
            "ix_exit_ticket_submissions_student_plan_version_created_at",
            "student_id",
            "plan_version_id",
            text("created_at DESC"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    student_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("student_profiles.student_id", name="fk_exit_ticket_submissions_student_id"),
        index=True,
    )
    plan_version_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("plan_versions.version_id"), index=True
    )
    results: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
