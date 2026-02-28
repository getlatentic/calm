"""add plan version approval fields

Revision ID: 20251229_04
Revises: 20251228_03
Create Date: 2025-12-29
"""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20251229_04"
down_revision = "20251228_03"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "plan_versions",
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'draft'"), nullable=False
        ),
    )
    op.add_column("plan_versions", sa.Column("approved_at", sa.DateTime(), nullable=True))
    op.add_column(
        "plan_versions", sa.Column("approved_by", sa.String(length=128), nullable=True)
    )
    op.add_column(
        "plan_versions",
        sa.Column("run_metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("plan_versions", "run_metadata")
    op.drop_column("plan_versions", "approved_by")
    op.drop_column("plan_versions", "approved_at")
    op.drop_column("plan_versions", "status")
