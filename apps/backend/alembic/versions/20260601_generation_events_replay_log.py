"""Add generation_events: the DB-persisted LLM replay log.

One row per LM call, captured cross-cuttingly via a DSPy callback, so offline
generation can be replayed during the presentation (cutting live latency) and
used as additional research data. Replaces mlflow's tracking role.

Revision ID: 20260601_generation_events_replay_log
Revises: 20260601_exit_ticket_objective_distractors
Create Date: 2026-06-01
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "20260601_generation_events_replay_log"
down_revision = "20260601_exit_ticket_objective_distractors"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "generation_events",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("seq", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("kind", sa.String(length=64), nullable=False, server_default="lm_call"),
        sa.Column("model", sa.String(length=200), nullable=False),
        sa.Column("correlation_id", sa.String(length=128), nullable=True),
        sa.Column("context", JSONB, nullable=False, server_default="{}"),
        sa.Column("request", JSONB, nullable=False, server_default="{}"),
        sa.Column("response", JSONB, nullable=False, server_default="{}"),
        sa.Column("duration_ms", sa.Float(), nullable=True),
        sa.Column("token_usage", JSONB, nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_generation_events_seq", "generation_events", ["seq"])
    op.create_index("ix_generation_events_kind", "generation_events", ["kind"])
    op.create_index(
        "ix_generation_events_correlation_id", "generation_events", ["correlation_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_generation_events_correlation_id", table_name="generation_events")
    op.drop_index("ix_generation_events_kind", table_name="generation_events")
    op.drop_index("ix_generation_events_seq", table_name="generation_events")
    op.drop_table("generation_events")
