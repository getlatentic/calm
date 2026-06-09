"""Rename teachers → users (unified identity table).

Phase A of the role-aware RBAC redesign: a single ``users`` table will carry
every authenticated identity (researcher, teacher, admin, rater, student)
instead of the original teachers-only table. No column changes, no data move —
only the table is renamed. The existing FK ``teacher_workspaces.teacher_id``
auto-tracks the rename in Postgres; its column name is retained because it
still semantically means "the teacher of this workspace".

Revision ID: 20260609_teachers_to_users
Revises: 20260608_study_parent_b
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "20260609_teachers_to_users"
down_revision: str | None = "20260608_study_parent_b"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.rename_table("teachers", "users")


def downgrade() -> None:
    op.rename_table("users", "teachers")
