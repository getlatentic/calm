from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.shared.time import utc_now


class Experiment(Base):
    __tablename__ = "experiments"
    __table_args__ = (
        UniqueConstraint(
            "teacher_workspace_id",
            "plan_version_id",
            name="uq_experiments_workspace_plan_version",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    experiment_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    experiment_code: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    teacher_workspace_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("teacher_workspaces.id"),
        index=True,
    )
    plan_version_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("plan_versions.version_id"),
        index=True,
    )
    focal_learner_ids_json: Mapped[list[str] | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )


class ExperimentExecution(Base):
    __tablename__ = "experiment_executions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    execution_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    experiment_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("experiments.id"),
        index=True,
    )
    hypothesis: Mapped[str] = mapped_column(String(8), index=True)
    attempt_number: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16), index=True)
    runtime_snapshot_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )


class ExperimentFocalCase(Base):
    __tablename__ = "experiment_focal_cases"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    experiment_focal_case_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    execution_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("experiment_executions.id"),
        index=True,
    )
    learner_id: Mapped[str] = mapped_column(String(64), index=True)
    focal_case_type: Mapped[str] = mapped_column(String(32), index=True)
    learner_state_snapshot_json: Mapped[dict] = mapped_column(JSONB)
    selection_metadata_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )


class ExperimentConditionRun(Base):
    __tablename__ = "experiment_condition_runs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    experiment_condition_run_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    execution_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("experiment_executions.id"),
        index=True,
    )
    focal_case_db_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("experiment_focal_cases.id"),
        nullable=True,
    )
    hypothesis: Mapped[str] = mapped_column(String(8), index=True)
    condition_code: Mapped[str] = mapped_column(String(8), index=True)
    learner_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    artefact_plan_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    artefact_build_job_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    artefact_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(16), index=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Reproducibility (eval-plan §23): the exact executable condition profile,
    # the validation outcome, and the model/prompt/corpus versions used for this
    # run — so the paper can prove C0-C3/P0-P1 were real differences, not labels.
    condition_profile_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    validation_result_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    runtime_snapshot_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    model_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    prompt_version: Mapped[str | None] = mapped_column(String(64), nullable=True)
    retrieval_corpus_version: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )


class EvaluationPacket(Base):
    __tablename__ = "evaluation_packets"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    evaluation_packet_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    execution_db_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("experiment_executions.id"),
        index=True,
    )
    packet_code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    hypothesis: Mapped[str] = mapped_column(String(8), index=True)
    status: Mapped[str] = mapped_column(String(16), index=True)
    primary_condition_run_id: Mapped[str] = mapped_column(String(64), index=True)
    experiment_focal_case_id: Mapped[str | None] = mapped_column(
        String(64),
        index=True,
        nullable=True,
    )
    export_refs_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    condition_run_ids_json: Mapped[list[str]] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, server_default=text("now()")
    )
