"""Study becomes the explicit parent of Experiment — schema part A (pre-backfill).

Adds ``experiments.investigation_db_id`` (nullable for now), drops the
``(workspace, lesson_period)`` uniqueness (multiple experiments per lesson are now
allowed), adds ``investigations.description``, and relaxes
``investigations.teacher_workspace_id`` to nullable so the global "Unfiled" study
(which has no workspace) can be created by the backfill.

Run order: this migration → ``experiment_investigation_backfill`` data migration
(``scripts/seed_experiment_investigation.py``) → ``20260608_study_parent_b``.

Revision ID: 20260608_study_parent_a
Revises: 20260608_experiment_workspace_lesson_uq
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20260608_study_parent_a"
down_revision: str | None = "20260608_experiment_workspace_lesson_uq"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "experiments",
        sa.Column("investigation_db_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        "ix_experiments_investigation_db_id", "experiments", ["investigation_db_id"]
    )
    op.create_foreign_key(
        "fk_experiments_investigation_db_id",
        "experiments",
        "investigations",
        ["investigation_db_id"],
        ["id"],
    )
    # Multiple experiments per (workspace, lesson_period) are now first-class.
    op.drop_constraint(
        "uq_experiments_workspace_lesson_period", "experiments", type_="unique"
    )
    op.add_column("investigations", sa.Column("description", sa.Text(), nullable=True))
    # A study no longer belongs to one workspace; allow NULL so the global
    # "Unfiled" study can exist. The column is dropped entirely in part B.
    op.alter_column(
        "investigations",
        "teacher_workspace_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "investigations",
        "teacher_workspace_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
    op.drop_column("investigations", "description")
    op.create_unique_constraint(
        "uq_experiments_workspace_lesson_period",
        "experiments",
        ["teacher_workspace_id", "lesson_period_id"],
    )
    op.drop_constraint(
        "fk_experiments_investigation_db_id", "experiments", type_="foreignkey"
    )
    op.drop_index("ix_experiments_investigation_db_id", table_name="experiments")
    op.drop_column("experiments", "investigation_db_id")
