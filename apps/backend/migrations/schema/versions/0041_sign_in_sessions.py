"""Keep a signed-in session per Google sign-in, by the hash of its token.

Revision ID: 0041_sign_in_sessions
Revises: 0040_drop_replay_runs
Create Date: 2026-11-18
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0041_sign_in_sessions"
down_revision = "0040_drop_replay_runs"
branch_labels = None
depends_on = None

_TABLE = "sign_in_sessions"


def upgrade() -> None:
    from app.db.coltypes import UUID
    from app.db.migration_utils import column_collation, has_table

    if has_table(_TABLE):
        return
    op.create_table(
        _TABLE,
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        mysql_charset="utf8mb4",
        mysql_collate=column_collation("users", "id"),
    )
    op.create_index("ix_sign_in_sessions_user_id", _TABLE, ["user_id"])
    op.create_index("ix_sign_in_sessions_token_hash", _TABLE, ["token_hash"], unique=True)
    op.create_index("ix_sign_in_sessions_expires_at", _TABLE, ["expires_at"])


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table(_TABLE):
        op.drop_table(_TABLE)
