"""Add objective + distractor-misconception columns to exit_ticket_items.

Supports the generated MCQ diagnostic: each item is tagged to a lesson objective
and each distractor carries a misconception code, so a selected wrong option
reveals the learner's misconception (objective-indexed learner state).

Revision ID: 20260601_exit_ticket_objective_distractors
Revises: 20260530_ao_textbook_linkage
Create Date: 2026-06-01
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "20260601_exit_ticket_objective_distractors"
down_revision = "20260530_ao_textbook_linkage"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "exit_ticket_items",
        sa.Column("lesson_objective_id", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "exit_ticket_items",
        sa.Column("option_misconceptions", JSONB, nullable=True),
    )
    op.create_index(
        "ix_exit_ticket_items_lesson_objective_id",
        "exit_ticket_items",
        ["lesson_objective_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_exit_ticket_items_lesson_objective_id", table_name="exit_ticket_items")
    op.drop_column("exit_ticket_items", "option_misconceptions")
    op.drop_column("exit_ticket_items", "lesson_objective_id")
