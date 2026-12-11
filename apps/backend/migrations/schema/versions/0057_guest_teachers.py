"""Guest teachers, opened from the guest link, and the model work each asks for.

Revision ID: 0057_guest_teachers
Revises: 0056_user_access_code_hash
Create Date: 2026-12-08
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0057_guest_teachers"
down_revision = "0056_user_access_code_hash"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.coltypes import UUID
    from app.db.migration_utils import column_collation, has_table

    # A foreign key's columns must share users.id's collation, which differs between databases.
    collation = column_collation("users", "id")

    if not has_table("guest_teachers"):
        op.create_table(
            "guest_teachers",
            sa.Column(
                "user_id",
                UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                primary_key=True,
            ),
            sa.Column("address_hash", sa.String(64), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index("ix_guest_teachers_address_hash", "guest_teachers", ["address_hash"])
        op.create_index("ix_guest_teachers_created_at", "guest_teachers", ["created_at"])
    if not has_table("guest_asks"):
        op.create_table(
            "guest_asks",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column(
                "user_id",
                UUID(as_uuid=True),
                sa.ForeignKey("guest_teachers.user_id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            mysql_charset="utf8mb4",
            mysql_collate=collation,
        )
        op.create_index("ix_guest_asks_user_id_created_at", "guest_asks", ["user_id", "created_at"])
        op.create_index("ix_guest_asks_created_at", "guest_asks", ["created_at"])


def downgrade() -> None:
    from app.db.migration_utils import has_table

    if has_table("guest_asks"):
        op.drop_table("guest_asks")
    if has_table("guest_teachers"):
        op.drop_table("guest_teachers")
