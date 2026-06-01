"""Add reproducibility columns to experiment_condition_runs.

Persists the exact executable condition profile, validation outcome, runtime
snapshot, and model/prompt/corpus versions per condition run (eval-plan §23) so
the experiment can prove C0-C3 / P0-P1 were real executable differences.

Revision ID: 20260601_condition_run_repro
Revises: 20260530_ao_textbook_linkage
Create Date: 2026-06-01
"""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "20260601_condition_run_repro"
down_revision = "20260530_ao_textbook_linkage"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "experiment_condition_runs",
        sa.Column("condition_profile_json", JSONB, nullable=True),
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("validation_result_json", JSONB, nullable=True),
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("runtime_snapshot_json", JSONB, nullable=True),
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("model_name", sa.String(length=128), nullable=True),
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("prompt_version", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "experiment_condition_runs",
        sa.Column("retrieval_corpus_version", sa.String(length=64), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("experiment_condition_runs", "retrieval_corpus_version")
    op.drop_column("experiment_condition_runs", "prompt_version")
    op.drop_column("experiment_condition_runs", "model_name")
    op.drop_column("experiment_condition_runs", "runtime_snapshot_json")
    op.drop_column("experiment_condition_runs", "validation_result_json")
    op.drop_column("experiment_condition_runs", "condition_profile_json")
