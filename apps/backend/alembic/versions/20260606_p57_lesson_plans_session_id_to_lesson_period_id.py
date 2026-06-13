"""P5.7 — ``lesson_plans.session_id`` (String) -> ``lesson_period_id`` (UUID FK).

Settles the polymorphic ``session_id`` column on `lesson_period` as the canonical
execution-side attach-point for `lesson_plan` (architecture recorded in
``docs/domain-architecture-baseline.md`` "Canonical Lesson Chain"). After this
migration, every `lesson_plan` is FK-attached to a real `lesson_periods.id` and
the SQL graph is no longer polymorphic.

Prerequisites:
- The data-side fixture/repoint has already run. See
  ``data_migrations/p57_research_lesson_period_fixture.py`` +
  ``scripts/seed_research_lesson_period_fixture.py``. That step creates the
  ``research_*`` fixture chain and re-points the 5 outlier lesson_plans whose
  ``session_id`` previously held a `class_sessions.session_id` string. After
  it runs, every ``lesson_plans.session_id`` holds the stringified UUID of a
  real ``lesson_periods.id``.

This migration:
- Renames the column ``session_id`` -> ``lesson_period_id`` (more honest about
  what it points at).
- Changes the type from ``VARCHAR(64)`` to ``UUID`` via ``USING <col>::uuid``.
- Adds ``fk_lesson_plans_lesson_period_id`` FK to ``lesson_periods.id``.
- Renames the matching b-tree index from ``ix_lesson_plans_session_id`` ->
  ``ix_lesson_plans_lesson_period_id``.

Reversible: ``downgrade()`` reverts the column type to ``VARCHAR(64)`` (via
``USING <col>::text``) and renames it back to ``session_id``. The FK is dropped;
the index is renamed. The synthetic research-fixture rows in
``schools/classes/teachers/courses_curriculum/term_class_subjects/teacher_workspaces/scheme_of_work/lesson_periods``
are NOT removed on downgrade — they're data the operator can clean up
deliberately if desired.

Audit-remediation P5.7 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p57_lesson_plans_session_id_to_lesson_period_id
Revises: 20260606_p55_drop_artefacts_orphaned
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p57_lesson_plans_session_id_to_lesson_period_id"
down_revision: str | None = "20260606_p55_drop_artefacts_orphaned"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Rename the column first (so the index name stays in sync with it).
    op.alter_column("lesson_plans", "session_id", new_column_name="lesson_period_id")
    op.execute("ALTER INDEX ix_lesson_plans_session_id RENAME TO ix_lesson_plans_lesson_period_id")
    # Cast the column type; the data-migration ran first, so every value is a UUID string.
    op.execute(
        "ALTER TABLE lesson_plans ALTER COLUMN lesson_period_id "
        "TYPE UUID USING lesson_period_id::uuid"
    )
    # Add the FK on the now-typed column.
    op.create_foreign_key(
        "fk_lesson_plans_lesson_period_id",
        "lesson_plans",
        "lesson_periods",
        ["lesson_period_id"],
        ["id"],
    )


def downgrade() -> None:
    op.drop_constraint("fk_lesson_plans_lesson_period_id", "lesson_plans", type_="foreignkey")
    op.execute(
        "ALTER TABLE lesson_plans ALTER COLUMN lesson_period_id "
        "TYPE VARCHAR(64) USING lesson_period_id::text"
    )
    op.execute("ALTER INDEX ix_lesson_plans_lesson_period_id RENAME TO ix_lesson_plans_session_id")
    op.alter_column("lesson_plans", "lesson_period_id", new_column_name="session_id")
