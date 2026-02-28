"""add subject profile fields to student profiles

Revision ID: 20251229_07
Revises: 20251229_06
Create Date: 2025-12-29
"""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20251229_07"
down_revision = "20251229_06"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "student_profiles", sa.Column("field_of_study", sa.String(length=32), nullable=True)
    )
    op.add_column(
        "student_profiles", sa.Column("trade_subject", sa.String(length=128), nullable=True)
    )
    op.add_column(
        "student_profiles",
        sa.Column("field_core_subjects", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )
    op.add_column(
        "student_profiles", sa.Column("language_level", sa.String(length=32), nullable=True)
    )
    op.add_column(
        "student_profiles", sa.Column("pace_preference", sa.String(length=32), nullable=True)
    )
    op.add_column(
        "student_profiles", sa.Column("time_budget_minutes", sa.Integer(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("student_profiles", "time_budget_minutes")
    op.drop_column("student_profiles", "pace_preference")
    op.drop_column("student_profiles", "language_level")
    op.drop_column("student_profiles", "field_core_subjects")
    op.drop_column("student_profiles", "trade_subject")
    op.drop_column("student_profiles", "field_of_study")
