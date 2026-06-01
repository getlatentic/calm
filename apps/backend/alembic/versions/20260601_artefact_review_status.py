"""Add review_status to artefacts (teacher approval gate for learner packs).

An auto-generated per-student pack is "pending" until a teacher approves it; only
approved packs are shown to the student. Defaults to "approved" so existing and
non-student artefacts remain visible.

Revision ID: 20260601_artefact_review_status
Revises: 20260601_artefact_revision_threads
Create Date: 2026-06-01
"""

from alembic import op

revision = "20260601_artefact_review_status"
down_revision = "20260601_artefact_revision_threads"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Idempotent: the shared dev DB may already carry these from a parallel branch.
    op.execute(
        "ALTER TABLE artefacts ADD COLUMN IF NOT EXISTS review_status VARCHAR(16) "
        "NOT NULL DEFAULT 'approved'"
    )
    op.execute("ALTER TABLE artefacts ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP")
    op.execute("ALTER TABLE artefacts ADD COLUMN IF NOT EXISTS reviewed_by VARCHAR(64)")
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_artefacts_review_status ON artefacts (review_status)"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_artefacts_review_status")
    op.execute("ALTER TABLE artefacts DROP COLUMN IF EXISTS reviewed_by")
    op.execute("ALTER TABLE artefacts DROP COLUMN IF EXISTS reviewed_at")
    op.execute("ALTER TABLE artefacts DROP COLUMN IF EXISTS review_status")
