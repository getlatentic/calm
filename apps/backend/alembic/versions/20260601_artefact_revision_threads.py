"""Add artefact revision threads + turns (human-in-the-loop feedback).

A revision thread is one chat-style conversation anchored to an artefact; each
turn records the teacher instruction (+ optional highlight) and the artefact
version it produced, forming an auditable, parent-linked revision history.

Revision ID: 20260601_artefact_revision_threads
Revises: 20260601_condition_run_reproducibility
Create Date: 2026-06-01
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "20260601_artefact_revision_threads"
down_revision = "20260601_condition_run_reproducibility"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "revision_threads",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("revision_thread_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column("artefact_type", sa.String(length=64), nullable=False),
        sa.Column("subject_id", sa.String(length=64), nullable=False),
        sa.Column("created_by", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_revision_threads_artefact_type", "revision_threads", ["artefact_type"])
    op.create_index("ix_revision_threads_subject_id", "revision_threads", ["subject_id"])

    op.create_table(
        "revision_turns",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("revision_turn_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column(
            "thread_db_id",
            UUID(as_uuid=True),
            sa.ForeignKey("revision_threads.id"),
            nullable=False,
        ),
        sa.Column("turn_number", sa.Integer(), nullable=False),
        sa.Column("instruction", sa.Text(), nullable=False),
        sa.Column("highlight_json", JSONB, nullable=True),
        sa.Column("base_version_id", sa.String(length=64), nullable=True),
        sa.Column("result_version_id", sa.String(length=64), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column(
            "validation_passed", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_revision_turns_thread_db_id", "revision_turns", ["thread_db_id"])


def downgrade() -> None:
    op.drop_index("ix_revision_turns_thread_db_id", table_name="revision_turns")
    op.drop_table("revision_turns")
    op.drop_index("ix_revision_threads_subject_id", table_name="revision_threads")
    op.drop_index("ix_revision_threads_artefact_type", table_name="revision_threads")
    op.drop_table("revision_threads")
