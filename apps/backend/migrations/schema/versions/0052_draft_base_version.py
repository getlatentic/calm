"""A draft keeps the version it revises and the chat that opened it.

Revision ID: 0052_draft_base_version
Revises: 0051_content_versions
Create Date: 2026-11-21
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

from app.db.migration_utils import has_column

revision = "0052_draft_base_version"
down_revision = "0051_content_versions"
branch_labels = None
depends_on = None

_TABLE = "content_drafts"


def upgrade() -> None:
    if not has_column(_TABLE, "based_on"):
        op.add_column(_TABLE, sa.Column("based_on", sa.Integer(), nullable=True))
    if not has_column(_TABLE, "made_in"):
        op.add_column(_TABLE, sa.Column("made_in", sa.String(64), nullable=True))


def downgrade() -> None:
    if has_column(_TABLE, "made_in"):
        op.drop_column(_TABLE, "made_in")
    if has_column(_TABLE, "based_on"):
        op.drop_column(_TABLE, "based_on")
