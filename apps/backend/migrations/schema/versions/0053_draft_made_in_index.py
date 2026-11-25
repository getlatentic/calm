"""Find the drafts a chat opened without reading every draft.

Revision ID: 0053_draft_made_in_index
Revises: 0052_draft_base_version
Create Date: 2026-11-21
"""

from __future__ import annotations

from alembic import op

revision = "0053_draft_made_in_index"
down_revision = "0052_draft_base_version"
branch_labels = None
depends_on = None

_INDEX = "ix_content_drafts_made_in"


def _has_index() -> bool:
    from app.db.migration_utils import _inspector

    return any(i["name"] == _INDEX for i in _inspector().get_indexes("content_drafts"))


def upgrade() -> None:
    if not _has_index():
        op.create_index(_INDEX, "content_drafts", ["made_in"])


def downgrade() -> None:
    if _has_index():
        op.drop_index(_INDEX, table_name="content_drafts")
