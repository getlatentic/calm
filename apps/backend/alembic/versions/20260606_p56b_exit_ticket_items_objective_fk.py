"""P5.6 Phase 1b — composite FK ``exit_ticket_items -> plan_version_objectives``.

Adds the composite foreign key that ties an exit_ticket_item to a specific
per-plan-version objective:

    exit_ticket_items (plan_version_id, lesson_objective_id)
      -> plan_version_objectives (plan_version_id, lesson_objective_id)

Run order requirement (encoded as two migrations to make the data step
explicit): the previous migration ``20260606_p56a_plan_version_objectives_table``
creates the table; ``scripts/seed_plan_version_objectives.py`` must have run
between the two — it backfills the table from
``plan_versions.session_plan -> lesson_plan_objectives`` JSONB and verifies
0 exit_ticket_items orphans against it. Running this migration before the
backfill would fail PG's FK validation (12 orphans in current live data
without the backfill).

The composite FK only fires when both source columns are non-null
(PG MATCH SIMPLE default). The lesson_objective_id column on exit_ticket_items
is nullable, so a row without an objective stays unaffected.

Reversible: ``downgrade()`` drops the FK; the table itself lives in
``20260606_p56a_plan_version_objectives_table``.

Audit-remediation P5.6 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p56b_exit_ticket_items_objective_fk
Revises: 20260606_p56a_plan_version_objectives_table
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p56b_exit_ticket_items_objective_fk"
down_revision: str | None = "20260606_p56a_plan_version_objectives_table"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_foreign_key(
        "fk_exit_ticket_items_plan_version_lesson_objective",
        "exit_ticket_items",
        "plan_version_objectives",
        ["plan_version_id", "lesson_objective_id"],
        ["plan_version_id", "lesson_objective_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_exit_ticket_items_plan_version_lesson_objective",
        "exit_ticket_items",
        type_="foreignkey",
    )
