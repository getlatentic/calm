"""One experiment per (workspace, lesson_period) — added after the backfill.

Pairs with ``20260608_experiment_lesson_period_decouple`` (which added the column)
and the ``experiment_lesson_period_backfill`` data migration (which populated it).
Adding the unique constraint here, after the backfill, avoids Postgres treating
multiple un-backfilled NULL ``lesson_period_id`` rows as distinct.

Revision ID: 20260608_experiment_workspace_lesson_uq
Revises: 20260608_experiment_lesson_period_decouple
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260608_experiment_workspace_lesson_uq"
down_revision: str | None = "20260608_experiment_lesson_period_decouple"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_experiments_workspace_lesson_period",
        "experiments",
        ["teacher_workspace_id", "lesson_period_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_experiments_workspace_lesson_period", "experiments", type_="unique"
    )
