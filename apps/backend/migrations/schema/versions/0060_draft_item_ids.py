"""The IDs a writer names a draft's list items by, so they stay fixed while it is written.

Revision ID: 0060_draft_item_ids
Revises: 0059_version_parts
Create Date: 2026-12-11
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0060_draft_item_ids"
down_revision = "0059_version_parts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.migration_utils import has_column

    if not has_column("content_drafts", "item_ids"):
        op.add_column("content_drafts", sa.Column("item_ids", sa.JSON(), nullable=True))


def downgrade() -> None:
    from app.db.migration_utils import has_column

    if has_column("content_drafts", "item_ids"):
        op.drop_column("content_drafts", "item_ids")
