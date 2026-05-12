"""Rename plan_ir_json to session_plan, drop dead columns.

Revision ID: 20260301_session_plan
Revises: 20260301_avg_age
Create Date: 2026-03-01
"""

from alembic import op

revision = "20260301_session_plan"
down_revision = "20260301_avg_age"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("plan_versions", "plan_ir_json", new_column_name="session_plan")
    op.drop_column("plan_versions", "plan_ir_ref")
    op.drop_column("plan_versions", "lesson_plan_text")
    op.drop_column("plan_versions", "lesson_plan_text_ref")


def downgrade() -> None:
    import sqlalchemy as sa

    op.add_column(
        "plan_versions",
        sa.Column("lesson_plan_text_ref", sa.String(256), nullable=False, server_default=""),
    )
    op.add_column(
        "plan_versions",
        sa.Column("lesson_plan_text", sa.Text(), nullable=True),
    )
    op.add_column(
        "plan_versions",
        sa.Column("plan_ir_ref", sa.String(256), nullable=False, server_default=""),
    )
    op.alter_column("plan_versions", "session_plan", new_column_name="plan_ir_json")
