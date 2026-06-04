"""add teachers.role (research-manager RBAC)

Revision ID: 20260604_role
Revises: 20260604_audit
Create Date: 2026-06-04

The role column was introduced with the research-manager RBAC via the ORM model +
runtime schema bootstrap. This migration makes the alembic path consistent so a
fresh, alembic-only database also gets the column. Idempotent: skips the add when
the column already exists (e.g. a DB that was bootstrapped before this migration).
"""

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision = "20260604_role"
down_revision = "20260604_audit"
branch_labels = None
depends_on = None


def _has_role_column() -> bool:
    bind = op.get_bind()
    columns = {column["name"] for column in sa.inspect(bind).get_columns("teachers")}
    return "role" in columns


def upgrade() -> None:
    if _has_role_column():
        return
    op.add_column(
        "teachers",
        sa.Column(
            "role",
            sa.String(length=32),
            nullable=False,
            server_default=sa.text("'teacher'"),
        ),
    )


def downgrade() -> None:
    if _has_role_column():
        op.drop_column("teachers", "role")
