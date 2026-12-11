"""Guest limits counted one request after another, and a guest's work handed to Google sign-in.

Revision ID: 0061_guest_locks_and_claims
Revises: 0060_draft_item_ids
Create Date: 2026-12-11
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0061_guest_locks_and_claims"
down_revision = "0060_draft_item_ids"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.db.migration_utils import has_column, has_table

    if not has_table("guest_limit_locks"):
        op.create_table(
            "guest_limit_locks",
            sa.Column("name", sa.String(32), primary_key=True),
            mysql_charset="utf8mb4",
        )
    if not has_column("guest_teachers", "claim_hash"):
        op.add_column("guest_teachers", sa.Column("claim_hash", sa.String(64), nullable=True))
        op.create_index(
            "ix_guest_teachers_claim_hash", "guest_teachers", ["claim_hash"], unique=True
        )
    if not has_column("guest_teachers", "claim_expires_at"):
        op.add_column("guest_teachers", sa.Column("claim_expires_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    from app.db.migration_utils import has_column, has_table

    if has_column("guest_teachers", "claim_expires_at"):
        op.drop_column("guest_teachers", "claim_expires_at")
    if has_column("guest_teachers", "claim_hash"):
        op.drop_index("ix_guest_teachers_claim_hash", table_name="guest_teachers")
        op.drop_column("guest_teachers", "claim_hash")
    if has_table("guest_limit_locks"):
        op.drop_table("guest_limit_locks")
