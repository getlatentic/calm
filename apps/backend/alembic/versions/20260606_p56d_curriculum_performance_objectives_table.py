"""P5.6 Phase 2a — create ``curriculum_performance_objectives`` table.

Promotes the curriculum-side performance objectives into a real curriculum-owned
table so ``plan_version_objectives.curriculum_objective_id`` can be FK-enforced
under a single-column FK (settled cardinality is N:1, see
``audit-remediation-todo.md`` P5.6 entry).

The legacy ``CurriculumSubtopic.performance_objectives`` JSONB is a plain string
array — not the source of the structured po-ids — so backfill is sourced from
``ao_textbook_objective_links`` (DISTINCT ``(subtopic_id,
curriculum_objective_id)``) by the data-migration step that runs between this
migration and the FK-add migration.

Run order:
1. ``alembic upgrade <this>`` — creates the table + indices.
2. ``uv run python -m scripts.seed_curriculum_performance_objectives`` — backfill.
3. ``alembic upgrade head`` — the P5.6 Phase 2b migration adds the FK.

Reversible: ``downgrade()`` drops the table.

Audit-remediation P5.6 Phase 2 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p56d_curriculum_performance_objectives_table
Revises: 20260606_p52ph4_lesson_deliveries_dedupe
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260606_p56d_curriculum_performance_objectives_table"
down_revision: str | None = "20260606_p52ph4_lesson_deliveries_dedupe"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "curriculum_performance_objectives",
        sa.Column("id", sa.dialects.postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("subtopic_id", sa.String(200), nullable=False),
        sa.Column("curriculum_objective_id", sa.String(200), nullable=False),
        sa.Column("curriculum_objective_text", sa.Text(), nullable=False),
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
            ["subtopic_id"],
            ["curriculum_subtopics.subtopic_id"],
            name="fk_curriculum_performance_objectives_subtopic_id",
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "curriculum_objective_id",
            name="uq_curriculum_performance_objectives_objective_id",
        ),
    )
    op.create_index(
        "ix_curriculum_performance_objectives_subtopic_id",
        "curriculum_performance_objectives",
        ["subtopic_id"],
        unique=False,
    )
    op.create_index(
        "ix_curriculum_performance_objectives_curriculum_objective_id",
        "curriculum_performance_objectives",
        ["curriculum_objective_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_curriculum_performance_objectives_curriculum_objective_id",
        table_name="curriculum_performance_objectives",
    )
    op.drop_index(
        "ix_curriculum_performance_objectives_subtopic_id",
        table_name="curriculum_performance_objectives",
    )
    op.drop_table("curriculum_performance_objectives")
