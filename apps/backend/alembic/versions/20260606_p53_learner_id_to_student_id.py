"""P5.3 — rename ``learner_id`` -> ``student_id`` on experiments tables.

The audit picked ``student_id`` as the canonical name for the student-identity
column (Rule 6: the ``learners`` domain owns identity, every other domain holds
an FK to ``student_profiles.student_id``). Two ``experiments`` ORM columns were
out of step with that rule:

- ``experiment_focal_cases.learner_id``       (NOT NULL)
- ``experiment_condition_runs.learner_id``    (nullable)

Both columns hold the canonical ``student_profiles.student_id`` value (Phase 0
orphan check returned 0/0). This migration renames them in place and renames
the matching b-tree indexes. Reversible.

This runs **before** P5.2 Phase 2 because the audit gates the focal-learner FK
on this rename.

Audit-remediation P5.3 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p53_learner_id_to_student_id
Revises: 20260606_p51_status_enums
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p53_learner_id_to_student_id"
down_revision: str | None = "20260606_p51_status_enums"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # experiment_focal_cases.learner_id -> student_id
    op.alter_column(
        "experiment_focal_cases",
        "learner_id",
        new_column_name="student_id",
        existing_type=None,
    )
    op.execute(
        "ALTER INDEX ix_experiment_focal_cases_learner_id "
        "RENAME TO ix_experiment_focal_cases_student_id"
    )

    # experiment_condition_runs.learner_id -> student_id
    op.alter_column(
        "experiment_condition_runs",
        "learner_id",
        new_column_name="student_id",
        existing_type=None,
    )
    op.execute(
        "ALTER INDEX ix_experiment_condition_runs_learner_id "
        "RENAME TO ix_experiment_condition_runs_student_id"
    )


def downgrade() -> None:
    op.execute(
        "ALTER INDEX ix_experiment_condition_runs_student_id "
        "RENAME TO ix_experiment_condition_runs_learner_id"
    )
    op.alter_column(
        "experiment_condition_runs",
        "student_id",
        new_column_name="learner_id",
        existing_type=None,
    )

    op.execute(
        "ALTER INDEX ix_experiment_focal_cases_student_id "
        "RENAME TO ix_experiment_focal_cases_learner_id"
    )
    op.alter_column(
        "experiment_focal_cases",
        "student_id",
        new_column_name="learner_id",
        existing_type=None,
    )
