"""add plan payload columns

Revision ID: 20251228_03
Revises: 20251228_02
Create Date: 2025-12-28
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20251228_03"
down_revision = "20251228_02"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("plan_versions", sa.Column("lesson_plan_text", sa.Text(), nullable=True))
    op.add_column(
        "plan_versions",
        sa.Column("plan_ir_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("plan_versions", "plan_ir_json")
    op.drop_column("plan_versions", "lesson_plan_text")
