"""A school says whether it is a real school or a teacher's personal workspace.

The schools that exist when the column is added are marked from their codes, so the unique
real-school name of the next revision never sees a personal workspace as a real school. The
``personal_workspaces`` data migration repeats the marking on every deploy and drops the id ending
from a personal workspace's name.

Revision ID: 0050_school_kind
Revises: 0049_school_names_not_unique
Create Date: 2026-11-20
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

from migrations.data.personal_workspaces import mark_personal_workspaces

revision = "0050_school_kind"
down_revision = "0049_school_names_not_unique"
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
    mark_personal_workspaces(op.get_bind())


def downgrade() -> None:
    if not _has_column("kind"):
        return
    op.drop_index(_INDEX, table_name=_TABLE)
    op.drop_column(_TABLE, "kind")
