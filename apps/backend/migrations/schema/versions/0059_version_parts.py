"""The parts a content version was written in, so a draft can reopen it.

Revision ID: 0059_version_parts
Revises: 0058_chat_todo
Create Date: 2026-12-10
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0059_version_parts"
down_revision = "0058_chat_todo"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.migration_utils import has_column

    if not has_column("content_versions", "parts"):
        op.add_column("content_versions", sa.Column("parts", sa.JSON(), nullable=True))


def downgrade() -> None:
    from app.db.migration_utils import has_column

    if has_column("content_versions", "parts"):
        op.drop_column("content_versions", "parts")
