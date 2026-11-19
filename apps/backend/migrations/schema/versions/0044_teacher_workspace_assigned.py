"""Record whether a teacher is still assigned to the subject of a class workspace.

Revision ID: 0044_teacher_workspace_assigned
Revises: 0043_workspace_plugins
Create Date: 2026-11-19
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0044_teacher_workspace_assigned"
down_revision = "0043_workspace_plugins"
branch_labels = None
depends_on = None

_TABLE = "teacher_workspaces"
_COLUMN = "assigned"


def upgrade() -> None:
    from app.db.migration_utils import has_column

    if not has_column(_TABLE, _COLUMN):
        op.add_column(
            _TABLE, sa.Column(_COLUMN, sa.Boolean(), server_default=sa.text("1"), nullable=False)
        )


def downgrade() -> None:
    from app.db.migration_utils import has_column

    if has_column(_TABLE, _COLUMN):
        op.drop_column(_TABLE, _COLUMN)
