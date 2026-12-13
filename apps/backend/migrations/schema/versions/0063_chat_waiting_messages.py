"""The messages a desk took for a chat's agent that have not begun, kept across a restart.

Revision ID: 0063_chat_waiting_messages
Revises: 0062_progress_event_kind
Create Date: 2026-12-12
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0063_chat_waiting_messages"
down_revision = "0062_progress_event_kind"
branch_labels = None
depends_on = None

_TABLE = "chat_waiting_messages"


def upgrade() -> None:
    from app.db.coltypes import JSON
    from app.db.migration_utils import has_table

    if not has_table(_TABLE):
        op.create_table(
            _TABLE,
            sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
            sa.Column("desk", sa.String(32), nullable=False),
            sa.Column("content_id", sa.String(64), nullable=False),
            sa.Column("chat_id", sa.String(64), nullable=True),
            sa.Column("text", sa.Text(), nullable=False),
            sa.Column("highlight", JSON(), nullable=True),
            sa.Column("requested_by", sa.String(255), nullable=True),
            sa.Column("base_version", sa.Integer(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
            mysql_charset="utf8mb4",
        )
        op.create_index(f"ix_{_TABLE}_desk", _TABLE, ["desk"])


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table(_TABLE):
        op.drop_table(_TABLE)
