"""P5.7 finish (step b) — FK the curriculum string columns to the new catalogs.

Closes audit §2.3 by enforcing that every `subject` / `track` / `grade` /
`term` value on the curriculum tables is a row in the matching catalog. The
denormalised columns stay in place (no rename) — they just gain a real
foreign-key constraint pointing at ``curriculum_*.name``. Existing query
patterns (e.g. ``WHERE subject = 'Mathematics'``) keep working unchanged.

Tables affected:

- ``curriculum_topics``: subject -> curriculum_subjects.name,
                         track   -> curriculum_tracks.name,
                         grade   -> curriculum_grades.name,
                         term    -> curriculum_terms.name
- ``class_sessions``:    same four FKs (subject / track / grade / term).
- ``reference_materials``: three FKs (subject / track / grade); the table
                           doesn't carry a term column.

The data-migration step ``scripts.seed_curriculum_subject_grade_term_catalogs``
must have run between the previous migration (which created the catalogs) and
this one — it backfills the catalogs from DISTINCT values in
``curriculum_topics`` and repairs the lone dirty empty-string `term` row.
Verified before this migration was written: 0 orphans across the 11 candidate
string columns.

Reversible: ``downgrade()`` drops all 11 FKs.

Audit-remediation P5.7 / §2.3 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p57b_b_curriculum_string_fks
Revises: 20260606_p57b_a_curriculum_string_catalogs
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p57b_b_curriculum_string_fks"
down_revision: str | None = "20260606_p57b_a_curriculum_string_catalogs"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


# (constraint_name, source_table, source_column, target_table) — FK target is
# always the catalog's ``name`` UNIQUE column (business-key target, per the
# canonical-key rule in ``domain-architecture-baseline.md``).
_FKS: tuple[tuple[str, str, str, str], ...] = (
    # curriculum_topics
    ("fk_curriculum_topics_subject", "curriculum_topics", "subject", "curriculum_subjects"),
    ("fk_curriculum_topics_track", "curriculum_topics", "track", "curriculum_tracks"),
    ("fk_curriculum_topics_grade", "curriculum_topics", "grade", "curriculum_grades"),
    ("fk_curriculum_topics_term", "curriculum_topics", "term", "curriculum_terms"),
    # class_sessions
    ("fk_class_sessions_subject", "class_sessions", "subject", "curriculum_subjects"),
    ("fk_class_sessions_track", "class_sessions", "track", "curriculum_tracks"),
    ("fk_class_sessions_grade", "class_sessions", "grade", "curriculum_grades"),
    ("fk_class_sessions_term", "class_sessions", "term", "curriculum_terms"),
    # reference_materials (no term column)
    ("fk_reference_materials_subject", "reference_materials", "subject", "curriculum_subjects"),
    ("fk_reference_materials_track", "reference_materials", "track", "curriculum_tracks"),
    ("fk_reference_materials_grade", "reference_materials", "grade", "curriculum_grades"),
)


def upgrade() -> None:
    for constraint_name, source_table, source_column, target_table in _FKS:
        op.create_foreign_key(
            constraint_name,
            source_table,
            target_table,
            [source_column],
            ["name"],
        )


def downgrade() -> None:
    for constraint_name, source_table, _src_col, _target_table in reversed(_FKS):
        op.drop_constraint(constraint_name, source_table, type_="foreignkey")
