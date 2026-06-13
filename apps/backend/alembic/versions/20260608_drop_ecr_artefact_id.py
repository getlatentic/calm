"""Drop the forward run->artefact pointer; keep the single artefact->run link.

``experiment_condition_runs.artefact_id`` (run -> its pack) and
``artefacts.experiment_condition_run_id`` (pack -> its run) stored the same
1:1 link on both sides. The June-6 FK-hardening pass added FK constraints to
both, which together formed an *enforced circular FK* — Postgres checks the
non-deferrable constraint at statement time, so the run/artefact insert order
tripped ``fk_artefacts_experiment_condition_run_id`` on every new run.

The link is now stored once, on the artefact side
(``Artefact.experiment_condition_run_id`` — an output points back at the run
that produced it; the same hub shape as evaluation_packets and
c4_governance_decisions). Code resolves a run's current pack via that
back-pointer. This drops the redundant forward column + its FK, removing the
cycle. No data loss: the dropped column was fully derivable from the surviving
back-pointer (verified 0 drift across all rows before the drop).

Deliberately NO unique constraint on the back-pointer: the relationship is 1:1
today but not guaranteed (a regenerated C4 pack or future multi-artefact run
would make it 1:many), so it stays unconstrained to allow that.

Revision ID: 20260608_drop_ecr_artefact_id
Revises: 20260607_execution_error_category
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260608_drop_ecr_artefact_id"
down_revision: str | None = "20260607_execution_error_category"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_constraint(
        "fk_experiment_condition_runs_artefact_id",
        "experiment_condition_runs",
        type_="foreignkey",
    )
    op.drop_column("experiment_condition_runs", "artefact_id")


def downgrade() -> None:
    op.add_column(
        "experiment_condition_runs",
        sa.Column("artefact_id", sa.String(length=64), nullable=True),
    )
    op.create_foreign_key(
        "fk_experiment_condition_runs_artefact_id",
        "experiment_condition_runs",
        "artefacts",
        ["artefact_id"],
        ["artefact_id"],
    )
