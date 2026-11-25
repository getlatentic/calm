"""Public self-study: anonymous guests, their sessions on a lesson, and their questions.

Revision ID: 0047_self_study
Revises: 0046_sign_in_handoffs
Create Date: 2026-11-24
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0047_self_study"
down_revision = "0046_sign_in_handoffs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.coltypes import JSON
    from app.db.migration_utils import column_collation, has_table

    collation = column_collation("plan_versions", "version_id")
    if not has_table("self_study_guests"):
        op.create_table(
            "self_study_guests",
            sa.Column("guest_id", sa.String(32), primary_key=True),
            sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
            sa.Column("address_hash", sa.String(64), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index("ix_self_study_guests_address_hash", "self_study_guests", ["address_hash"])
        op.create_index("ix_self_study_guests_created_at", "self_study_guests", ["created_at"])
    if not has_table("self_study_sessions"):
        op.create_table(
            "self_study_sessions",
            sa.Column("session_id", sa.String(32), primary_key=True),
            sa.Column(
                "guest_id",
                sa.String(32),
                sa.ForeignKey("self_study_guests.guest_id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "plan_version_id",
                sa.String(64),
                sa.ForeignKey("plan_versions.version_id"),
                nullable=False,
            ),
            sa.Column("status", sa.String(16), nullable=False),
            sa.Column("check_kind", sa.String(16), nullable=False),
            sa.Column("item_ids", JSON, nullable=False),
            sa.Column("results", JSON, nullable=True),
            sa.Column("bands", JSON, nullable=True),
            sa.Column("questions_correct", sa.Integer(), nullable=True),
            sa.Column("questions_total", sa.Integer(), nullable=True),
            sa.Column("sections_total", sa.Integer(), nullable=True),
            sa.Column("steps", JSON, nullable=False),
            sa.Column("manifest", JSON, nullable=True),
            sa.Column("sections_read", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("failure", sa.String(64), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index("ix_self_study_sessions_guest_id", "self_study_sessions", ["guest_id"])
        op.create_index(
            "ix_self_study_sessions_plan_version_id", "self_study_sessions", ["plan_version_id"]
        )
        op.create_index("ix_self_study_sessions_created_at", "self_study_sessions", ["created_at"])
    if not has_table("self_study_questions"):
        op.create_table(
            "self_study_questions",
            sa.Column("question_id", sa.String(32), primary_key=True),
            sa.Column(
                "session_id",
                sa.String(32),
                sa.ForeignKey("self_study_sessions.session_id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("step_id", sa.String(64), nullable=False),
            sa.Column("question", sa.Text(), nullable=False),
            sa.Column("answer", sa.Text(), nullable=False),
            sa.Column("refused", sa.Boolean(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index(
            "ix_self_study_questions_session_id", "self_study_questions", ["session_id"]
        )
        op.create_index(
            "ix_self_study_questions_created_at", "self_study_questions", ["created_at"]
        )


def downgrade() -> None:
    op.drop_table("self_study_questions")
    op.drop_table("self_study_sessions")
    op.drop_table("self_study_guests")
