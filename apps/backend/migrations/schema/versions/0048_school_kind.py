"""A school says whether it is a real school or a teacher's personal workspace.

The data migration ``personal_workspaces`` marks the existing personal workspaces.

Revision ID: 0048_school_kind
Revises: 0047_school_names_not_unique
Create Date: 2026-11-20
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0048_school_kind"
down_revision = "0047_school_names_not_unique"
branch_labels = None
depends_on = None

_TABLE = "schools"
_INDEX = "ix_schools_kind"


def _has_column(name: str) -> bool:
    from app.db.migration_utils import _inspector

    return any(column["name"] == name for column in _inspector().get_columns(_TABLE))


def upgrade() -> None:
    if _has_column("kind"):
        return
    op.add_column(
        _TABLE,
        sa.Column("kind", sa.String(16), nullable=False, server_default="school"),
    )
    op.create_index(_INDEX, _TABLE, ["kind"])


def downgrade() -> None:
    if not _has_column("kind"):
        return
    op.drop_index(_INDEX, table_name=_TABLE)
    op.drop_column(_TABLE, "kind")
