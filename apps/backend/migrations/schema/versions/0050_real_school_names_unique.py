"""Two real schools cannot share a name; personal workspaces still can.

``real_school_name`` is the name of a real school and NULL for a personal workspace, and MySQL
lets any number of rows hold NULL in a unique index. On a database where personal workspaces
already share a name, run the ``personal_workspaces`` data migration before this revision.

Revision ID: 0050_real_school_names_unique
Revises: 0049_school_kind
Create Date: 2026-11-20
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0050_real_school_names_unique"
down_revision = "0049_school_kind"
branch_labels = None
depends_on = None

_TABLE = "schools"
_COLUMN = "real_school_name"
_UNIQUE = "uq_schools_real_school_name"


def _has_column() -> bool:
    from app.db.migration_utils import _inspector

    return any(column["name"] == _COLUMN for column in _inspector().get_columns(_TABLE))


def upgrade() -> None:
    if _has_column():
        return
    op.add_column(
        _TABLE,
        sa.Column(
            _COLUMN,
            sa.String(128),
            sa.Computed("CASE WHEN kind = 'school' THEN name END", persisted=True),
        ),
    )
    op.create_unique_constraint(_UNIQUE, _TABLE, [_COLUMN])


def downgrade() -> None:
    if not _has_column():
        return
    op.drop_constraint(_UNIQUE, _TABLE, type_="unique")
    op.drop_column(_TABLE, _COLUMN)
