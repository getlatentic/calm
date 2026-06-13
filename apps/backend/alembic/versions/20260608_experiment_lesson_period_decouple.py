"""Decouple an experiment from the production lesson plan (schema).

The experiment is now created against a lesson FIRST; its own plan is authored +
frozen by the teacher afterwards. So:

- add ``experiments.lesson_period_id`` (the lesson/topic the experiment studies),
- make ``experiments.plan_version_id`` NULLABLE (NULL while awaiting its plan),
- drop the old (workspace, plan_version_id) unique constraint.

Pure schema. The lesson_period_id backfill + the new (workspace, lesson_period_id)
unique constraint land in a follow-up migration AFTER the data_migrations backfill
(Postgres treats NULLs as distinct, so the uq can't be added before backfill).

Revision ID: 20260608_experiment_lesson_period_decouple
Revises: 20260608_condition_run_failed_status
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision: str = "20260608_experiment_lesson_period_decouple"
down_revision: str | None = "20260608_condition_run_failed_status"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "experiments",
        sa.Column("lesson_period_id", UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        "ix_experiments_lesson_period_id",
        "experiments",
        ["lesson_period_id"],
    )
    op.create_foreign_key(
        "fk_experiments_lesson_period_id",
        "experiments",
        "lesson_periods",
        ["lesson_period_id"],
        ["id"],
    )
    op.alter_column("experiments", "plan_version_id", existing_type=sa.String(64), nullable=True)
    op.drop_constraint("uq_experiments_workspace_plan_version", "experiments", type_="unique")


def downgrade() -> None:
    op.create_unique_constraint(
        "uq_experiments_workspace_plan_version",
        "experiments",
        ["teacher_workspace_id", "plan_version_id"],
    )
    op.alter_column("experiments", "plan_version_id", existing_type=sa.String(64), nullable=False)
    op.drop_constraint("fk_experiments_lesson_period_id", "experiments", type_="foreignkey")
    op.drop_index("ix_experiments_lesson_period_id", table_name="experiments")
    op.drop_column("experiments", "lesson_period_id")
