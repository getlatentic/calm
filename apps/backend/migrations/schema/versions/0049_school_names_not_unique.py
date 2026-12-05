"""A school's name need not be unique; its code is what tells two schools apart.

Two teachers with the same name each own "<name>'s classes", so a personal workspace's name no
longer carries part of their id to be unique. Creating or renaming a school still refuses a name
another school has; only the database's own rule goes. Downgrading restores the rule, which
refuses to run while two schools share a name.

Revision ID: 0049_school_names_not_unique
Revises: 0048_self_study_note_first
Create Date: 2026-11-20
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0049_school_names_not_unique"
down_revision = "0048_self_study_note_first"
branch_labels = None
depends_on = None

_TABLE = "schools"
_INDEX = "ix_schools_name"


def _name_is_unique() -> bool:
    from app.db.migration_utils import _inspector

    return any(
        index["name"] == _INDEX and index["unique"] for index in _inspector().get_indexes(_TABLE)
    )


def upgrade() -> None:
    if not _name_is_unique():
        return
    op.drop_index(_INDEX, table_name=_TABLE)
    op.create_index(_INDEX, _TABLE, ["name"], unique=False)


def downgrade() -> None:
    if _name_is_unique():
        return
    shared = op.get_bind().execute(
        sa.text(
            "SELECT COUNT(*) FROM (SELECT name FROM schools GROUP BY name HAVING COUNT(*) > 1) s"
        )
    )
    if shared.scalar_one():
        raise RuntimeError("schools share a name: rename them before restoring a unique name")
    op.drop_index(_INDEX, table_name=_TABLE)
    op.create_index(_INDEX, _TABLE, ["name"], unique=True)
