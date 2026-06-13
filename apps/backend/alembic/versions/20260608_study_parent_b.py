"""Study becomes the explicit parent of Experiment — schema part B (post-backfill).

Run AFTER ``experiment_investigation_backfill`` has filed every experiment into a
study. Enforces ``experiments.investigation_db_id`` NOT NULL, then removes the now
obsolete lesson pre-scoping (``investigation_lessons``) and the study's single
workspace anchor (``investigations.teacher_workspace_id``).

Revision ID: 20260608_study_parent_b
Revises: 20260608_study_parent_a
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20260608_study_parent_b"
down_revision: str | None = "20260608_study_parent_a"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "experiments",
        "investigation_db_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
    op.drop_table("investigation_lessons")
    # Dropping the column also drops its dependent FK + index in Postgres.
    op.drop_column("investigations", "teacher_workspace_id")


def downgrade() -> None:
    op.add_column(
        "investigations",
        sa.Column("teacher_workspace_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        "ix_investigations_teacher_workspace_id",
        "investigations",
        ["teacher_workspace_id"],
    )
    op.create_foreign_key(
        "fk_investigations_teacher_workspace_id",
        "investigations",
        "teacher_workspaces",
        ["teacher_workspace_id"],
        ["id"],
    )
    op.create_table(
        "investigation_lessons",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "investigation_db_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("investigations.id"),
            nullable=False,
        ),
        sa.Column(
            "lesson_period_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("lesson_periods.id"),
            nullable=False,
        ),
        sa.Column("position", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.UniqueConstraint(
            "investigation_db_id",
            "lesson_period_id",
            name="uq_investigation_lessons_lesson",
        ),
    )
    op.create_index(
        "ix_investigation_lessons_investigation_db_id",
        "investigation_lessons",
        ["investigation_db_id"],
    )
    op.create_index(
        "ix_investigation_lessons_lesson_period_id",
        "investigation_lessons",
        ["lesson_period_id"],
    )
    op.alter_column(
        "experiments",
        "investigation_db_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
