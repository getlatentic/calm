"""Record who belongs to each workspace (a school), and the invitations into one.

Revision ID: 0042_school_members_and_invites
Revises: 0041_sign_in_sessions
Create Date: 2026-11-19
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0042_school_members_and_invites"
down_revision = "0041_sign_in_sessions"
branch_labels = None
depends_on = None

_MEMBERS = "school_members"
_INVITES = "school_invites"


def upgrade() -> None:
    from app.db.coltypes import UUID
    from app.db.migration_utils import column_collation, has_table

    collation = column_collation("users", "id")
    if not has_table(_MEMBERS):
        op.create_table(
            _MEMBERS,
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column(
                "school_id",
                UUID(as_uuid=True),
                sa.ForeignKey("schools.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "user_id",
                UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("role", sa.Enum("owner", "teacher", name="workspace_role"), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.UniqueConstraint("school_id", "user_id", name="uq_school_members_user"),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index("ix_school_members_school_id", _MEMBERS, ["school_id"])
        op.create_index("ix_school_members_user_id", _MEMBERS, ["user_id"])
    if not has_table(_INVITES):
        op.create_table(
            _INVITES,
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column(
                "school_id",
                UUID(as_uuid=True),
                sa.ForeignKey("schools.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("email", sa.String(255), nullable=False),
            sa.Column("token_hash", sa.String(64), nullable=False),
            sa.Column(
                "invited_by",
                UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("accepted_at", sa.DateTime(), nullable=True),
            sa.Column(
                "accepted_by",
                UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("revoked_at", sa.DateTime(), nullable=True),
            sa.Column("emailed", sa.Boolean(), nullable=False),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index("ix_school_invites_school_id", _INVITES, ["school_id"])
        op.create_index("ix_school_invites_email", _INVITES, ["email"])
        op.create_index("ix_school_invites_token_hash", _INVITES, ["token_hash"], unique=True)


def downgrade() -> None:
    from app.db.migration_utils import has_table

    for table in (_INVITES, _MEMBERS):
        if has_table(table):
            op.drop_table(table)
