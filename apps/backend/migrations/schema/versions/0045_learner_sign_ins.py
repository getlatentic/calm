"""Record each learner's sign-in: their student ID and the hash of their password.

Revision ID: 0045_learner_sign_ins
Revises: 0044_teacher_workspace_assigned
Create Date: 2026-11-19
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0045_learner_sign_ins"
down_revision = "0044_teacher_workspace_assigned"
branch_labels = None
depends_on = None

_TABLE = "learner_sign_ins"


def upgrade() -> None:
    from app.db.coltypes import UUID
    from app.db.migration_utils import column_collation, has_table

    if has_table(_TABLE):
        return
    op.create_table(
        _TABLE,
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("username", sa.String(32), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("must_change", sa.Boolean(), nullable=False, server_default=sa.text("1")),
        sa.Column("failed_attempts", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("locked_until", sa.DateTime(), nullable=True),
        sa.Column("changed_at", sa.DateTime(), nullable=False),
        mysql_charset="utf8mb4",
        mysql_collate=column_collation("users", "id"),
    )
    op.create_index("ix_learner_sign_ins_username", _TABLE, ["username"], unique=True)


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table(_TABLE):
        op.drop_table(_TABLE)
