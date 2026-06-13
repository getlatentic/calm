"""P5.7 finish (step a) — create the 4 curriculum-identity reference catalogs.

Closes the second half of audit §2.3 ("subject/grade/term double-modelling")
by promoting the denormalised string columns on `curriculum_topics` /
`class_sessions` / `reference_materials` to reference catalogs the curriculum
domain owns.

The school-side `subjects` / `grade_levels` / `terms` / academic_years` tables
encode what a *school offers* (institutional choice). These new
``curriculum_*`` reference tables encode what the *NERDC curriculum publishes*
(curriculum identity). The two sides aren't joined — curriculum has its own
``track`` dimension that the school side doesn't model, and curriculum's
``Mathematics (Further)`` / ``Mathematics (General)`` are track-qualified
subjects that don't have school-side counterparts.

Run order:
1. ``alembic upgrade <this>`` — create the 4 catalog tables.
2. ``uv run python -m scripts.seed_curriculum_subject_grade_term_catalogs`` —
   repair the lone dirty-term row + populate the catalogs from DISTINCT
   values in ``curriculum_topics``; verify 0 orphans across the 11 candidate
   string columns before exiting non-zero.
3. ``alembic upgrade head`` — the P5.7-finish step b migration adds the FK
   constraints to the existing string columns on the 3 curriculum tables.

Reversible: ``downgrade()`` drops the 4 tables.

Audit-remediation P5.7 (see ``docs/audit-remediation-todo.md``) — closes §2.3.

Revision ID: 20260606_p57b_a_curriculum_string_catalogs
Revises: 20260606_p56e_plan_version_objectives_curriculum_fk
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260606_p57b_a_curriculum_string_catalogs"
down_revision: str | None = "20260606_p56e_plan_version_objectives_curriculum_fk"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# (table_name, name_length) — one entry per catalog.
_CATALOGS: tuple[tuple[str, int], ...] = (
    ("curriculum_subjects", 128),
    ("curriculum_tracks", 64),
    ("curriculum_grades", 32),
    ("curriculum_terms", 32),
)


def upgrade() -> None:
    for table_name, name_length in _CATALOGS:
        op.create_table(
            table_name,
            sa.Column("id", sa.dialects.postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("name", sa.String(name_length), nullable=False),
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
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("name", name=f"uq_{table_name}_name"),
        )
        op.create_index(f"ix_{table_name}_name", table_name, ["name"], unique=False)


def downgrade() -> None:
    for table_name, _length in reversed(_CATALOGS):
        op.drop_index(f"ix_{table_name}_name", table_name=table_name)
        op.drop_table(table_name)
