"""Assessment release gate — track when a teacher releases the exit assessment.

Adds ``plan_versions.assessment_released_at`` + ``assessment_released_by`` so the
exit assessment stays hidden from students until the teacher explicitly sends it.
Pure schema (two nullable columns); existing rows default to NULL = not released.

Revision ID: 20260609_assessment_release
Revises: 20260609_rater_assignments
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260609_assessment_release"
down_revision: str | None = "20260609_rater_assignments"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "plan_versions",
        sa.Column("assessment_released_at", sa.DateTime(), nullable=True),
    )
    op.add_column(
        "plan_versions",
        sa.Column("assessment_released_by", sa.String(length=128), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("plan_versions", "assessment_released_by")
    op.drop_column("plan_versions", "assessment_released_at")
