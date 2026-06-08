"""Add ``failed`` to the condition_run_status enum.

Per-condition generation is now resilient: when one C0–C3 condition's
generation fails, the others that succeeded are persisted + frozen, and the
failed one gets a ``FAILED`` ``ExperimentConditionRun`` row (with the error)
that the research admin can retry on its own. That needs a new enum value.

``ALTER TYPE … ADD VALUE`` is additive and safe on PostgreSQL 12+ (the project
runs PG 16); the value is only *added* here, never used in this transaction, so
it commits cleanly. ``IF NOT EXISTS`` keeps it idempotent.

Revision ID: 20260608_condition_run_failed_status
Revises: 20260608_experiment_is_sandbox
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260608_condition_run_failed_status"
down_revision: str | None = "20260608_experiment_is_sandbox"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TYPE condition_run_status ADD VALUE IF NOT EXISTS 'failed'")


def downgrade() -> None:
    # PostgreSQL cannot drop a value from an enum type; leaving 'failed' in place
    # is harmless (no rows reference it after a downgrade of the dependent code).
    pass
