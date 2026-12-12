"""A progress event's kind, kept by MySQL from its payload, so a page finds a run's start by index.

Revision ID: 0061_progress_event_kind
Revises: 0060_draft_item_ids
Create Date: 2026-12-12
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

from app.infra.progress import KIND_OF_PAYLOAD

revision = "0061_progress_event_kind"
down_revision = "0060_draft_item_ids"
branch_labels = None
depends_on = None

_TABLE = "progress_events"
_INDEX = "ix_progress_events_channel_kind"


def upgrade() -> None:
    from app.db.migration_utils import has_column

    if has_column(_TABLE, "kind"):
        return
    op.add_column(
        _TABLE, sa.Column("kind", sa.String(64), sa.Computed(KIND_OF_PAYLOAD, persisted=True))
    )
    op.create_index(_INDEX, _TABLE, ["channel", "kind"])


def downgrade() -> None:
    from app.db.migration_utils import has_column

    if not has_column(_TABLE, "kind"):
        return
    op.drop_index(_INDEX, _TABLE)
    op.drop_column(_TABLE, "kind")
