"""Hand a finished Google sign-in to the frontend with a code that works once.

Revision ID: 0046_sign_in_handoffs
Revises: 0045_learner_sign_ins
Create Date: 2026-11-20
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0046_sign_in_handoffs"
down_revision = "0045_learner_sign_ins"
branch_labels = None
depends_on = None

_TABLE = "sign_in_handoffs"


def upgrade() -> None:
    from app.db.coltypes import UUID
    from app.db.migration_utils import column_collation, has_table

    if has_table(_TABLE):
        return
    op.create_table(
        _TABLE,
        sa.Column("code_hash", sa.String(64), primary_key=True),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        mysql_charset="utf8mb4",
        mysql_collate=column_collation("users", "id"),
    )
    op.create_index("ix_sign_in_handoffs_user_id", _TABLE, ["user_id"])
    op.create_index("ix_sign_in_handoffs_expires_at", _TABLE, ["expires_at"])


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table(_TABLE):
        op.drop_table(_TABLE)
