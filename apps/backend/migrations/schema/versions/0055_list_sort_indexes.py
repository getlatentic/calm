"""The lists that page the experiments, schools and users sort on an index, not on every row.

Revision ID: 0055_list_sort_indexes
Revises: 0054_draft_made_in_index
Create Date: 2026-12-04
"""

from __future__ import annotations

from alembic import op

revision = "0055_list_sort_indexes"
down_revision = "0054_draft_made_in_index"
branch_labels = None
depends_on = None

_INDEXES = (
    ("ix_experiments_created_at", "experiments", "created_at"),
    ("ix_schools_created_at", "schools", "created_at"),
    ("ix_users_full_name", "users", "full_name"),
)


def _has_index(name: str, table: str) -> bool:
    from app.db.migration_utils import _inspector

    return any(index["name"] == name for index in _inspector().get_indexes(table))


def upgrade() -> None:
    for name, table, column in _INDEXES:
        if not _has_index(name, table):
            op.create_index(name, table, [column])


def downgrade() -> None:
    for name, table, _ in _INDEXES:
        if _has_index(name, table):
            op.drop_index(name, table_name=table)
