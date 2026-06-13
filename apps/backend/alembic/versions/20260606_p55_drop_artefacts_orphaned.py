"""P5.5 — drop ``artefacts.orphaned`` now that real FKs enforce the graph.

The ``orphaned`` boolean was a hand-rolled substitute for the missing FK on
``artefacts.experiment_condition_run_id``. That FK landed in the previous P5.2
migration; the catalog now refuses dangling references at write time, so the
application-maintained boolean is redundant. P5.5 retires it.

Read of live data before this commit returned ``count(*) WHERE orphaned = true``
== 0, so no live row depends on the column. Reversible: ``downgrade`` recreates
the column with the previous default ``false``.

Audit-remediation P5.5 (see ``docs/audit-remediation-todo.md``).

Revision ID: 20260606_p55_drop_artefacts_orphaned
Revises: 20260606_p52_fk_hardening_phase_1_and_2
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260606_p55_drop_artefacts_orphaned"
down_revision: str | None = "20260606_p52_fk_hardening_phase_1_and_2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_column("artefacts", "orphaned")


def downgrade() -> None:
    op.add_column(
        "artefacts",
        sa.Column(
            "orphaned",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
