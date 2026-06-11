"""P5.2 Phase 4 / audit §2.4 — dedupe ``lesson_deliveries`` duplicate FK columns.

The table previously carried duplicate columns from an incomplete rename:

| Old (drop)         | New survivor              | Target                       |
| ------------------ | ------------------------- | ---------------------------- |
| workspace_id       | teacher_workspace_id      | teacher_workspaces.id        |
| syllabus_day_id    | lesson_period_id          | lesson_periods.id            |
| date               | delivered_on              | -- (just a clearer name)     |

Each old/new pair pointed at the same parent table; rows would have had to
keep both columns in sync. The live row count is ``0`` (verified before this
migration was written) so there's no back-fill step — just drop the old
columns + their FKs + indexes, then promote the survivors to ``NOT NULL``
where the semantics call for it.

Survivor nullability after this migration:
- ``teacher_workspace_id``: ``NOT NULL`` — every delivery belongs to a workspace.
- ``lesson_period_id``: ``NOT NULL`` — every delivery is anchored to a period.
- ``delivered_on``: stays ``NULL``-able — a planned delivery has no actual date
  until it happens.

Reversible: ``downgrade()`` re-creates the dropped columns + their FKs +
indexes and relaxes the survivor columns back to ``NULL``-able. The original
schema had the old columns as ``NOT NULL`` and the new ones as nullable; the
downgrade matches that. Cycled up/down/up against the live DB.

Audit-remediation P5.2 Phase 4 / §2.4 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p52ph4_lesson_deliveries_dedupe
Revises: 20260606_p52ph3_terms_academic_year_id_index
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20260606_p52ph4_lesson_deliveries_dedupe"
down_revision: str | None = "20260606_p52ph3_terms_academic_year_id_index"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The legacy names below only exist on databases that lived through the
    # ``lessons`` -> ``lesson_deliveries`` rename; a fresh replay of the chain
    # never creates them. IF EXISTS keeps the chain replayable from zero
    # (caught 2026-06-11 rebuilding a clean dev database).
    # 1. Drop the old-style FKs that share their target tables with the survivors.
    op.execute("ALTER TABLE lesson_deliveries DROP CONSTRAINT IF EXISTS lessons_workspace_id_fkey")
    op.execute(
        "ALTER TABLE lesson_deliveries DROP CONSTRAINT IF EXISTS lessons_syllabus_day_id_fkey"
    )

    # 2. Drop the now-redundant indexes on the old columns.
    op.execute("DROP INDEX IF EXISTS ix_lessons_workspace_id")
    op.execute("DROP INDEX IF EXISTS ix_lessons_syllabus_day_id")

    # 3. Drop the duplicate columns.
    op.execute("ALTER TABLE lesson_deliveries DROP COLUMN IF EXISTS workspace_id")
    op.execute("ALTER TABLE lesson_deliveries DROP COLUMN IF EXISTS syllabus_day_id")
    op.execute('ALTER TABLE lesson_deliveries DROP COLUMN IF EXISTS "date"')

    # 4. Promote the survivor FK columns to NOT NULL.
    op.alter_column(
        "lesson_deliveries",
        "teacher_workspace_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
    op.alter_column(
        "lesson_deliveries",
        "lesson_period_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )

    # 5. Index the survivors (no index existed on either before).
    op.create_index(
        "ix_lesson_deliveries_teacher_workspace_id",
        "lesson_deliveries",
        ["teacher_workspace_id"],
        unique=False,
    )
    op.create_index(
        "ix_lesson_deliveries_lesson_period_id",
        "lesson_deliveries",
        ["lesson_period_id"],
        unique=False,
    )


def downgrade() -> None:
    # Reverse the indexes + NOT NULL promotion on the survivors.
    op.drop_index("ix_lesson_deliveries_lesson_period_id", table_name="lesson_deliveries")
    op.drop_index("ix_lesson_deliveries_teacher_workspace_id", table_name="lesson_deliveries")
    op.alter_column(
        "lesson_deliveries",
        "lesson_period_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
    op.alter_column(
        "lesson_deliveries",
        "teacher_workspace_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )

    # Re-add the dropped columns + indexes + FKs in their previous shape.
    op.add_column(
        "lesson_deliveries",
        sa.Column("date", sa.Date(), nullable=True),
    )
    op.add_column(
        "lesson_deliveries",
        sa.Column("syllabus_day_id", postgresql.UUID(as_uuid=True), nullable=False),
    )
    op.add_column(
        "lesson_deliveries",
        sa.Column("workspace_id", postgresql.UUID(as_uuid=True), nullable=False),
    )
    op.create_index(
        "ix_lessons_syllabus_day_id",
        "lesson_deliveries",
        ["syllabus_day_id"],
        unique=False,
    )
    op.create_index(
        "ix_lessons_workspace_id",
        "lesson_deliveries",
        ["workspace_id"],
        unique=False,
    )
    op.create_foreign_key(
        "lessons_syllabus_day_id_fkey",
        "lesson_deliveries",
        "lesson_periods",
        ["syllabus_day_id"],
        ["id"],
    )
    op.create_foreign_key(
        "lessons_workspace_id_fkey",
        "lesson_deliveries",
        "teacher_workspaces",
        ["workspace_id"],
        ["id"],
    )
