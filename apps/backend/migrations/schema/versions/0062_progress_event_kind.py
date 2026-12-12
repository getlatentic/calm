"""A progress event's kind, derived from its payload and indexed, so a page finds a run's start.

The column is VIRTUAL: MySQL adds it without copying the table, and builds the index while
jobs keep writing events. Both statements name that algorithm and lock, so MySQL refuses
them rather than fall back to copying the table or blocking writes.

Revision ID: 0062_progress_event_kind
Revises: 0061_guest_locks_and_claims
Create Date: 2026-12-12
"""

from __future__ import annotations

from alembic import op

revision = "0062_progress_event_kind"
down_revision = "0061_guest_locks_and_claims"
branch_labels = None
depends_on = None

_TABLE = "progress_events"
_INDEX = "ix_progress_events_channel_kind"
_KIND_OF_PAYLOAD = "substr(json_unquote(json_extract(payload, '$.kind')), 1, 64)"


def upgrade() -> None:
    from app.db.migration_utils import has_column, has_index

    if not has_column(_TABLE, "kind"):
        op.execute(
            f"ALTER TABLE {_TABLE} ADD COLUMN kind VARCHAR(64) "
            f"GENERATED ALWAYS AS ({_KIND_OF_PAYLOAD}) VIRTUAL, ALGORITHM=INSTANT"
        )
    if not has_index(_TABLE, _INDEX):
        op.execute(
            f"ALTER TABLE {_TABLE} ADD INDEX {_INDEX} (channel, kind), ALGORITHM=INPLACE, LOCK=NONE"
        )


def downgrade() -> None:
    from app.db.migration_utils import has_column, has_index

    if has_index(_TABLE, _INDEX):
        op.drop_index(_INDEX, _TABLE)
    if has_column(_TABLE, "kind"):
        op.drop_column(_TABLE, "kind")
