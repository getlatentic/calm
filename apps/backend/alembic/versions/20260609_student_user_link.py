"""Link student_profiles to users (Phase F of the RBAC redesign).

Adds a nullable ``user_id`` FK from ``student_profiles`` to ``users``. A student
who logs in binds 1:1 to a User row with role='student'; research-only synthetic
identities (no ``code``) leave ``user_id`` NULL.

Revision ID: 20260609_student_user_link
Revises: 20260609_rater_user_link
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20260609_student_user_link"
down_revision: str | None = "20260609_rater_user_link"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "student_profiles",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        "ix_student_profiles_user_id", "student_profiles", ["user_id"], unique=True
    )
    op.create_foreign_key(
        "fk_student_profiles_user_id",
        "student_profiles",
        "users",
        ["user_id"],
        ["id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_student_profiles_user_id", "student_profiles", type_="foreignkey"
    )
    op.drop_index("ix_student_profiles_user_id", table_name="student_profiles")
    op.drop_column("student_profiles", "user_id")
