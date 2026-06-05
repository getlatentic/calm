"""reconcile dev-DB drift to the model baseline

Drops two orphaned ``experiment_condition_runs`` columns that the model no longer
declares, and tightens two columns to NOT NULL to match the models (verified: 0
nulls present). Brings the live DB into agreement with the squashed baseline.

Revision ID: 20260605_reconcile
Revises: 6c050c69694f
Create Date: 2026-06-05
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20260605_reconcile"
down_revision = "6c050c69694f"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Orphaned columns — present in the live DB from old migrations, absent on a
    # clean baseline DB. IF EXISTS keeps this a no-op on fresh DBs (the models
    # never declared them, so the baseline doesn't create them).
    op.execute(
        "ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS retrieval_corpus_version"
    )
    op.execute("ALTER TABLE experiment_condition_runs DROP COLUMN IF EXISTS runtime_snapshot_json")
    # Tighten to NOT NULL to match the models (no nulls exist).
    op.alter_column(
        "classes",
        "school_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
    op.alter_column(
        "term_class_subjects",
        "class_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "term_class_subjects",
        "class_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
    op.alter_column(
        "classes",
        "school_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("runtime_snapshot_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("retrieval_corpus_version", sa.String(length=64), nullable=True),
    )
