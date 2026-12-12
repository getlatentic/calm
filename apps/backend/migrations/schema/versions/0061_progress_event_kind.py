"""A progress event's kind, derived from its payload and indexed, so a page finds a run's start.

The column is VIRTUAL: MySQL adds it without copying the table, and builds the index while
jobs keep writing events.

Revision ID: 0061_progress_event_kind
Revises: 0060_draft_item_ids
Create Date: 2026-12-12
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0061_progress_event_kind"
down_revision = "0060_draft_item_ids"
branch_labels = None
depends_on = None

_TABLE = "progress_events"
_INDEX = "ix_progress_events_channel_kind"
_KIND_OF_PAYLOAD = "substr(json_unquote(json_extract(payload, '$.kind')), 1, 64)"


def upgrade() -> None:
    from app.db.migration_utils import has_column, has_index

    if not has_column(_TABLE, "kind"):
        op.add_column(
            _TABLE,
            sa.Column("kind", sa.String(64), sa.Computed(_KIND_OF_PAYLOAD, persisted=False)),
        )
    if not has_index(_TABLE, _INDEX):
        op.create_index(_INDEX, _TABLE, ["channel", "kind"])


def downgrade() -> None:
    from app.db.migration_utils import has_column, has_index

    if has_index(_TABLE, _INDEX):
        op.drop_index(_INDEX, _TABLE)
    if has_column(_TABLE, "kind"):
        op.drop_column(_TABLE, "kind")
