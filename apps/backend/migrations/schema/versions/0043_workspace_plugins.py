"""Record the library plugins each workspace has added.

Revision ID: 0043_workspace_plugins
Revises: 0042_school_members_and_invites
Create Date: 2026-11-19
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0043_workspace_plugins"
down_revision = "0042_school_members_and_invites"
branch_labels = None
depends_on = None

_TABLE = "workspace_plugins"


def upgrade() -> None:
    from app.db.coltypes import UUID
    from app.db.migration_utils import column_collation, has_table

    if has_table(_TABLE):
        return
    op.create_table(
        _TABLE,
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "school_id",
            UUID(as_uuid=True),
            sa.ForeignKey("schools.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("folder", sa.String(64), nullable=False),
        sa.Column(
            "added_by",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("added_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("school_id", "folder", name="uq_workspace_plugins_folder"),
        mysql_charset="utf8mb4",
        mysql_collate=column_collation("users", "id"),
    )
    op.create_index("ix_workspace_plugins_school_id", _TABLE, ["school_id"])


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table(_TABLE):
        op.drop_table(_TABLE)
