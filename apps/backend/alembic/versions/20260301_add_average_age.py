"""Add average_age column to grade_levels.

Revision ID: 20260301_avg_age
Revises: 20260301_workspace_tcs
Create Date: 2026-03-01
"""
import sqlalchemy as sa

from alembic import op

revision = "20260301_avg_age"
down_revision = "20260301_workspace_tcs"
branch_labels = None
depends_on = None

# JSS1=11, JSS2=12, JSS3=13, SS1=15, SS2=16, SS3=17
_SEED = {
    "JSS1": 11,
    "JSS2": 12,
    "JSS3": 13,
    "SS1": 15,
    "SS2": 16,
    "SS3": 17,
}


def upgrade() -> None:
    op.add_column("grade_levels", sa.Column("average_age", sa.Integer(), nullable=True))

    grade_levels = sa.table(
        "grade_levels",
        sa.column("name", sa.String),
        sa.column("average_age", sa.Integer),
    )
    for name, age in _SEED.items():
        op.execute(
            grade_levels.update()
            .where(grade_levels.c.name == name)
            .values(average_age=age)
        )


def downgrade() -> None:
    op.drop_column("grade_levels", "average_age")
