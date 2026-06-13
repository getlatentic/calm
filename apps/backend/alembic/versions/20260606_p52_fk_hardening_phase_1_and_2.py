"""P5.2 — FK-hardening Phase 1 + Phase 2 (the student/submission/rating + experiment graph).

Promotes 12 ``String(64)`` business-key columns to real FOREIGN KEYs that the
PG catalog enforces, so the student <-> artefact <-> condition-run <-> evaluation
graph can no longer dangle. Every target column already carries a UNIQUE index
(verified at migration time), and every source column was confirmed 0-orphan
against its target before this migration was written (see the read-only Phase 0
check; gate from the audit-todo entry).

Phase 1 — student/submission/rating path (4 net-new FKs; the
``student_item_responses.student_id`` FK already exists under the auto-named
``student_item_responses_student_id_fkey`` and is skipped here)
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

| Source                                | Target                          |
| ------------------------------------- | ------------------------------- |
| exit_ticket_submissions.student_id    | student_profiles.student_id     |
| events.student_id                     | student_profiles.student_id     |
| artefact_plans.student_id             | student_profiles.student_id     |
| artefacts.student_id                  | student_profiles.student_id     |

Phase 2 — experiment graph (7 FKs); gated on the P5.3 ``learner_id`` -> ``student_id``
rename, which has already landed in the previous migration.

- experiment_focal_cases.student_id          -> student_profiles.student_id
- experiment_condition_runs.student_id       -> student_profiles.student_id
- experiment_condition_runs.artefact_plan_id -> artefact_plans.artefact_plan_id
- experiment_condition_runs.artefact_id      -> artefacts.artefact_id
- evaluation_packets.primary_condition_run_id         -> ECR.experiment_condition_run_id
- artefacts.experiment_condition_run_id               -> ECR.experiment_condition_run_id
- c4_governance_decisions.experiment_condition_run_id -> ECR.experiment_condition_run_id

(``ECR`` = ``experiment_condition_runs`` — abbreviated to fit the line budget.)

ON DELETE / ON UPDATE policy
~~~~~~~~~~~~~~~~~~~~~~~~~~~~

- All FKs use the PG default ``ON UPDATE NO ACTION ON DELETE NO ACTION`` —
  i.e. the FK is an integrity check, not a cascade. We never re-key these
  surrogate ids in practice; cascade-delete would silently destroy research
  artefacts, which is the wrong default for a research dataset.
- The optional/nullable source columns (``artefact_plan_id``, ``artefact_id``,
  ``student_id`` on ``experiment_condition_runs``, ``experiment_condition_run_id``
  on ``artefacts``) stay nullable; the FK only fires when the value is non-null.

Reversible: ``downgrade()`` drops every FK created here, leaving the columns
as plain ``String(64)`` again.

Audit-remediation P5.2 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p52_fk_hardening_phase_1_and_2
Revises: 20260606_p53_learner_id_to_student_id
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260606_p52_fk_hardening_phase_1_and_2"
down_revision: str | None = "20260606_p53_learner_id_to_student_id"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


# (constraint_name, source_table, source_column, target_table, target_column)
_FKS: tuple[tuple[str, str, str, str, str], ...] = (
    # --- Phase 1: student/submission/rating path ---
    (
        "fk_exit_ticket_submissions_student_id",
        "exit_ticket_submissions",
        "student_id",
        "student_profiles",
        "student_id",
    ),
    (
        "fk_events_student_id",
        "events",
        "student_id",
        "student_profiles",
        "student_id",
    ),
    (
        "fk_artefact_plans_student_id",
        "artefact_plans",
        "student_id",
        "student_profiles",
        "student_id",
    ),
    (
        "fk_artefacts_student_id",
        "artefacts",
        "student_id",
        "student_profiles",
        "student_id",
    ),
    # --- Phase 2: experiment graph (after P5.3 rename) ---
    (
        "fk_experiment_focal_cases_student_id",
        "experiment_focal_cases",
        "student_id",
        "student_profiles",
        "student_id",
    ),
    (
        "fk_experiment_condition_runs_student_id",
        "experiment_condition_runs",
        "student_id",
        "student_profiles",
        "student_id",
    ),
    (
        "fk_experiment_condition_runs_artefact_plan_id",
        "experiment_condition_runs",
        "artefact_plan_id",
        "artefact_plans",
        "artefact_plan_id",
    ),
    (
        "fk_experiment_condition_runs_artefact_id",
        "experiment_condition_runs",
        "artefact_id",
        "artefacts",
        "artefact_id",
    ),
    (
        "fk_evaluation_packets_primary_condition_run_id",
        "evaluation_packets",
        "primary_condition_run_id",
        "experiment_condition_runs",
        "experiment_condition_run_id",
    ),
    (
        "fk_artefacts_experiment_condition_run_id",
        "artefacts",
        "experiment_condition_run_id",
        "experiment_condition_runs",
        "experiment_condition_run_id",
    ),
    (
        "fk_c4_governance_decisions_experiment_condition_run_id",
        "c4_governance_decisions",
        "experiment_condition_run_id",
        "experiment_condition_runs",
        "experiment_condition_run_id",
    ),
)


def upgrade() -> None:
    for constraint_name, source_table, source_column, target_table, target_column in _FKS:
        op.create_foreign_key(
            constraint_name,
            source_table,
            target_table,
            [source_column],
            [target_column],
        )


def downgrade() -> None:
    for constraint_name, source_table, _src_col, _tgt_table, _tgt_col in reversed(_FKS):
        op.drop_constraint(constraint_name, source_table, type_="foreignkey")
