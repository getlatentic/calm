"""Add experiment lifecycle status (research-manager end-study action).

An experiment is "active" until a researcher ends the study; ended studies stop
accepting new executions and are surfaced as closed on the research dashboard.
Defaults to "active" so existing experiments stay open.

Revision ID: 20260602_experiment_lifecycle
Revises: 20260601_artefact_review_status
Create Date: 2026-06-02
"""

from alembic import op

revision = "20260602_experiment_lifecycle"
down_revision = "20260601_artefact_review_status"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Idempotent: the shared dev DB may already carry these from a parallel branch.
    op.execute(
        "ALTER TABLE experiments ADD COLUMN IF NOT EXISTS lifecycle_status VARCHAR(16) "
        "NOT NULL DEFAULT 'active'"
    )
    op.execute("ALTER TABLE experiments ADD COLUMN IF NOT EXISTS ended_at TIMESTAMP")
    op.execute("ALTER TABLE experiments ADD COLUMN IF NOT EXISTS ended_by VARCHAR(64)")
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_experiments_lifecycle_status "
        "ON experiments (lifecycle_status)"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_experiments_lifecycle_status")
    op.execute("ALTER TABLE experiments DROP COLUMN IF EXISTS ended_by")
    op.execute("ALTER TABLE experiments DROP COLUMN IF EXISTS ended_at")
    op.execute("ALTER TABLE experiments DROP COLUMN IF EXISTS lifecycle_status")
