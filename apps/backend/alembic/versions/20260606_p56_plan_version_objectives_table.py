"""P5.6 Phase 1 — promote per-plan-version objectives JSONB to a real table.

Creates ``plan_version_objectives`` (derived projection of
``plan_versions.session_plan -> lesson_plan_objectives``) and a composite
foreign key from ``exit_ticket_items(plan_version_id, lesson_objective_id)``
into it. The JSONB stays as the LLM's canonical write shape; the table is
kept in sync on every plan_version write (and via this migration's backfill
helper for the historic data).

Run order:
1. ``alembic upgrade head`` (this migration) — creates the table + UNIQUE
   constraint. The composite FK on ``exit_ticket_items`` is **not** added in
   this step because the table would be empty.
2. ``uv run python -m scripts.seed_plan_version_objectives`` — backfills
   every plan_version's session_plan objectives into the table. Confirms
   0 ``exit_ticket_items`` orphans against the new table before exiting
   non-zero.
3. ``alembic upgrade head`` again (the follow-up step migration
   ``20260606_p56b_exit_ticket_items_objective_fk``) — adds the composite
   FK once the backfill is in place. (For convenience this two-step ordering
   is encoded as two migrations: P5.6a here, P5.6b after the data migration.)

Reversible: ``downgrade()`` drops the table; the composite FK lives in P5.6b
and is dropped first by that migration's downgrade.

Audit-remediation P5.6 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p56a_plan_version_objectives_table
Revises: 20260606_p57_lesson_plans_session_id_to_lesson_period_id
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260606_p56a_plan_version_objectives_table"
down_revision: str | None = "20260606_p57_lesson_plans_session_id_to_lesson_period_id"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "plan_version_objectives",
        sa.Column("id", sa.dialects.postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("plan_version_id", sa.String(64), nullable=False),
        sa.Column("lesson_objective_id", sa.String(64), nullable=False),
        sa.Column("objective_text", sa.Text(), nullable=False),
        sa.Column("objective_order", sa.Integer(), nullable=False),
        sa.Column("kc_type", sa.String(32), nullable=True),
        sa.Column("kc_focus", sa.Text(), nullable=True),
        sa.Column("curriculum_objective_id", sa.String(200), nullable=True),
        sa.Column("curriculum_objective_text", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["plan_version_id"],
            ["plan_versions.version_id"],
            name="fk_plan_version_objectives_plan_version_id",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "plan_version_id",
            "lesson_objective_id",
            name="uq_plan_version_objectives_pv_lop",
        ),
    )
    op.create_index(
        "ix_plan_version_objectives_plan_version_id",
        "plan_version_objectives",
        ["plan_version_id"],
        unique=False,
    )
    op.create_index(
        "ix_plan_version_objectives_lesson_objective_id",
        "plan_version_objectives",
        ["lesson_objective_id"],
        unique=False,
    )
    op.create_index(
        "ix_plan_version_objectives_curriculum_objective_id",
        "plan_version_objectives",
        ["curriculum_objective_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_plan_version_objectives_curriculum_objective_id",
        table_name="plan_version_objectives",
    )
    op.drop_index(
        "ix_plan_version_objectives_lesson_objective_id",
        table_name="plan_version_objectives",
    )
    op.drop_index(
        "ix_plan_version_objectives_plan_version_id",
        table_name="plan_version_objectives",
    )
    op.drop_table("plan_version_objectives")
