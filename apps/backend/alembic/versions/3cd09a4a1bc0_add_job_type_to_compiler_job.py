"""add_job_type_to_compiler_job

Revision ID: 3cd09a4a1bc0
Revises: acc454e0f566
Create Date: 2026-01-05 12:32:14.892483

"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "3cd09a4a1bc0"
down_revision: Union[str, None] = "acc454e0f566"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add job_type column to compiler_jobs
    op.add_column(
        "compiler_jobs",
        sa.Column(
            "job_type", sa.String(length=32), server_default=sa.text("'generic'"), nullable=False
        ),
    )


def downgrade() -> None:
    op.drop_column("compiler_jobs", "job_type")
