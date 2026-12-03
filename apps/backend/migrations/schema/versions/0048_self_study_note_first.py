"""Self-study opens with the lesson's note: the quick-check and streamed-step columns go.

Revision ID: 0048_self_study_note_first
Revises: 0047_self_study
Create Date: 2026-11-26
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0048_self_study_note_first"
down_revision = "0047_self_study"
branch_labels = None
depends_on = None

DROPPED = (
    "check_kind",
    "item_ids",
    "results",
    "bands",
    "questions_correct",
    "questions_total",
    "steps",
)


def upgrade() -> None:
    from app.db.migration_utils import has_column

    for column in DROPPED:
        if has_column("self_study_sessions", column):
            op.drop_column("self_study_sessions", column)


def downgrade() -> None:
    from app.db.coltypes import JSON

    op.add_column(
        "self_study_sessions",
        sa.Column("check_kind", sa.String(16), nullable=False, server_default="choice"),
    )
    op.add_column("self_study_sessions", sa.Column("item_ids", JSON, nullable=True))
    op.add_column("self_study_sessions", sa.Column("results", JSON, nullable=True))
    op.add_column("self_study_sessions", sa.Column("bands", JSON, nullable=True))
    op.add_column(
        "self_study_sessions", sa.Column("questions_correct", sa.Integer(), nullable=True)
    )
    op.add_column("self_study_sessions", sa.Column("questions_total", sa.Integer(), nullable=True))
    op.add_column("self_study_sessions", sa.Column("steps", JSON, nullable=True))
