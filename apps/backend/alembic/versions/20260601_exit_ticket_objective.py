"""Add lesson_objective_id to exit_ticket_items.

Exit-ticket questions need to map to the lesson objective they assess so a graded
submission can produce per-objective mastery (the objective-indexed learner state
that drives P1 personalisation). The table was previously unused.

Revision ID: 20260601_exit_ticket_objective
Revises: 20260601_condition_run_repro
Create Date: 2026-06-01
"""

import sqlalchemy as sa

from alembic import op

revision = "20260601_exit_ticket_objective"
down_revision = "20260601_condition_run_repro"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "exit_ticket_items",
        sa.Column("lesson_objective_id", sa.String(length=64), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("exit_ticket_items", "lesson_objective_id")
