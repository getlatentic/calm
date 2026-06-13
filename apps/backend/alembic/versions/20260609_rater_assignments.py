"""rater_assignments table — Phase H of the RBAC redesign.

One row binds a rater to a *scope* within an experiment (a lesson for H1, a
focal case for H2, an audit item for source-audit), with a flag marking
adjudicators for the audit tiebreaker case. Distribution rules from the eval
protocol (max 3 raters per H1 lesson, max 3 per H2 focal case, exactly 2
non-adjudicator auditors per audit item) are enforced by the assignment
service — this schema only carries the FK + uniqueness invariants.

Revision ID: 20260609_rater_assignments
Revises: 20260609_student_user_link
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20260609_rater_assignments"
down_revision: str | None = "20260609_student_user_link"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "rater_assignments",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("assignment_id", sa.String(length=64), nullable=False, unique=True),
        sa.Column(
            "experiment_db_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("experiments.id"),
            nullable=False,
            index=True,
        ),
        sa.Column(
            "rater_db_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("evaluation_raters.id"),
            nullable=False,
            index=True,
        ),
        # ``H1`` | ``H2`` | ``audit`` — what kind of work this binds the rater to.
        sa.Column("hypothesis", sa.String(length=16), nullable=False, index=True),
        # The scope of work within the experiment. For H1 a lesson_period_id (UUID
        # str); for H2 the experiment_focal_case_id (public id); for audit the
        # audit_item_id (public id). String for shape-flexibility across scope kinds.
        sa.Column("scope_id", sa.String(length=64), nullable=False, index=True),
        sa.Column(
            "is_adjudicator",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("assigned_by", sa.String(length=128), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.UniqueConstraint(
            "experiment_db_id",
            "rater_db_id",
            "hypothesis",
            "scope_id",
            name="uq_rater_assignments_unique",
        ),
    )


def downgrade() -> None:
    op.drop_table("rater_assignments")
