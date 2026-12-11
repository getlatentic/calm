"""A chat's to-do list: what was asked in it and is not done yet.

Revision ID: 0058_chat_todo
Revises: 0057_guest_teachers
Create Date: 2026-12-09
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0058_chat_todo"
down_revision = "0057_guest_teachers"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.migration_utils import has_column

    if not has_column("revision_threads", "todo"):
        op.add_column("revision_threads", sa.Column("todo", sa.JSON(), nullable=True))


def downgrade() -> None:
    from app.db.migration_utils import has_column

    if has_column("revision_threads", "todo"):
        op.drop_column("revision_threads", "todo")
