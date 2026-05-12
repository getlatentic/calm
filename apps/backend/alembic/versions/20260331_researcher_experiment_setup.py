"""Add school defaults and experiment tracking metadata.

Revision ID: 20260331_research_setup
Revises: 20260329_textbook_records
Create Date: 2026-03-31
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20260331_research_setup"
down_revision = "20260329_textbook_records"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "schools",
        sa.Column("default_academic_year", sa.String(length=32), nullable=True),
    )
    op.add_column(
        "schools",
        sa.Column("current_term", sa.String(length=32), nullable=True),
    )

    op.add_column(
        "experiments",
        sa.Column("experiment_code", sa.String(length=128), nullable=True),
    )
    op.add_column(
        "experiments",
        sa.Column("focal_learner_ids_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )

    connection = op.get_bind()
    rows = connection.execute(
        sa.text("SELECT id FROM experiments ORDER BY created_at ASC, experiment_id ASC")
    ).fetchall()
    for index, row in enumerate(rows, start=1):
        connection.execute(
            sa.text(
                "UPDATE experiments "
                "SET experiment_code = :experiment_code "
                "WHERE id = :experiment_id"
            ),
            {
                "experiment_code": f"EXP-LEGACY-{index:03d}",
                "experiment_id": row.id,
            },
        )

    op.alter_column("experiments", "experiment_code", nullable=False)
    op.create_index(
        "ix_experiments_experiment_code",
        "experiments",
        ["experiment_code"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("ix_experiments_experiment_code", table_name="experiments")
    op.drop_column("experiments", "focal_learner_ids_json")
    op.drop_column("experiments", "experiment_code")
    op.drop_column("schools", "current_term")
    op.drop_column("schools", "default_academic_year")
