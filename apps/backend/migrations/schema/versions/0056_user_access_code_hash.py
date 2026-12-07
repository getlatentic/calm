"""An access code is stored as its hash, apart from the account's name.

Revision ID: 0056_user_access_code_hash
Revises: 0055_list_sort_indexes
Create Date: 2026-12-07
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0056_user_access_code_hash"
down_revision = "0055_list_sort_indexes"
branch_labels = None
depends_on = None


_INDEX = "ix_users_access_code_hash"


def upgrade() -> None:
    from app.db.migration_utils import has_column, has_index

    if not has_column("users", "access_code_hash"):
        op.add_column("users", sa.Column("access_code_hash", sa.String(64), nullable=True))
    if not has_index("users", _INDEX):
        op.create_index(_INDEX, "users", ["access_code_hash"], unique=True)


def downgrade() -> None:
    from app.db.migration_utils import has_column, has_index

    if has_index("users", _INDEX):
        op.drop_index(_INDEX, table_name="users")
    if has_column("users", "access_code_hash"):
        op.drop_column("users", "access_code_hash")
