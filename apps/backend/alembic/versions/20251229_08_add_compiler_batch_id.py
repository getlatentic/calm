"""add batch_id to compiler jobs

Revision ID: 20251229_08
Revises: 20251229_07
Create Date: 2025-12-29
"""

import sqlalchemy as sa

from alembic import op

revision = "20251229_08"
down_revision = "20251229_07"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("compiler_jobs", sa.Column("batch_id", sa.String(length=64), nullable=True))
    op.create_index("ix_compiler_jobs_batch_id", "compiler_jobs", ["batch_id"])


def downgrade() -> None:
    op.drop_index("ix_compiler_jobs_batch_id", table_name="compiler_jobs")
    op.drop_column("compiler_jobs", "batch_id")
