"""P5.2 Phase 3 (tail) — index ``terms.academic_year_id`` to match the FK source convention.

The ``fk_terms_academic_year_id`` foreign key already exists; the missing piece
was the b-tree index on the source column. Every other FK source column in
``app/domains/school/models/*`` declares ``index=True`` (see ``Class.school_id``,
``Class.grade_level_id``, ``Course.subject_id``, ``Course.grade_level_id``);
``terms.academic_year_id`` was the lone exception, paired with the stale
``# Ideally FK`` comment in the ORM that this commit also retires.

This wraps up the trailing item in the audit's P5.2 Phase 3 plan that wasn't
blocked on P5.7 (the session restructure) or P5.6 (objectives). The remaining
Phase 3 candidate (``exit_ticket_items.lesson_objective_id``) is now covered by
the composite FK landed in ``20260606_p56b_exit_ticket_items_objective_fk``.

Audit-remediation P5.2 Phase 3 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p52ph3_terms_academic_year_id_index
Revises: 20260606_p56c_drop_json_suffix
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p52ph3_terms_academic_year_id_index"
down_revision: str | None = "20260606_p56c_drop_json_suffix"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "ix_terms_academic_year_id",
        "terms",
        ["academic_year_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_terms_academic_year_id", table_name="terms")
