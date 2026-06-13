"""P5.6 Phase 2b — FK ``plan_version_objectives.curriculum_objective_id`` -> curriculum.

Adds the single-column FK that ties each per-plan-version lesson objective to
its source curriculum performance objective:

    plan_version_objectives.curriculum_objective_id
      -> curriculum_performance_objectives.curriculum_objective_id

Cardinality is 1:1 by the ``LessonPlanObjective`` Pydantic contract
(``curriculum_objective_id: str = Field(..., min_length=1)``) — the FK is a
plain N:1 reference, the parent is the curriculum table, the child many-to-one.

Run order: the previous migration creates the table; the data-migration step
``uv run python -m scripts.seed_curriculum_performance_objectives`` populates
it from the existing ``ao_textbook_objective_links`` rows; THIS migration
adds the FK. Verified before this migration was written: every distinct
``plan_version_objectives.curriculum_objective_id`` value in live data exists
in the new table (0 orphans).

The ``plan_version_objectives.curriculum_objective_id`` column stays nullable
so the FK only fires when the value is non-null.

Reversible: ``downgrade()`` drops the FK; the table itself lives in the
previous migration.

Audit-remediation P5.6 Phase 2 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p56e_plan_version_objectives_curriculum_fk
Revises: 20260606_p56d_curriculum_performance_objectives_table
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p56e_plan_version_objectives_curriculum_fk"
down_revision: str | None = "20260606_p56d_curriculum_performance_objectives_table"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_foreign_key(
        "fk_plan_version_objectives_curriculum_objective_id",
        "plan_version_objectives",
        "curriculum_performance_objectives",
        ["curriculum_objective_id"],
        ["curriculum_objective_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_plan_version_objectives_curriculum_objective_id",
        "plan_version_objectives",
        type_="foreignkey",
    )
