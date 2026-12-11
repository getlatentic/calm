"""A lock row for each guest limit, so requests at once are counted one after another.

Revision ID: 0061_guest_limit_locks
Revises: 0060_draft_item_ids
Create Date: 2026-12-11
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0061_guest_limit_locks"
down_revision = "0060_draft_item_ids"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.migration_utils import has_table

    if not has_table("guest_limit_locks"):
        op.create_table(
            "guest_limit_locks",
            sa.Column("name", sa.String(32), primary_key=True),
            mysql_charset="utf8mb4",
        )


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table("guest_limit_locks"):
        op.drop_table("guest_limit_locks")
