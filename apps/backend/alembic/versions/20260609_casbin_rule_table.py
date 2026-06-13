"""casbin_rule table for the policy storage adapter.

Phase B of the role-aware RBAC redesign: Casbin's async SQLAlchemy adapter
persists policy + role-grant rows in this single canonical table. Schema is the
adapter's standard shape (ptype + v0..v5), kept here in Alembic so all DDL
moves through one place rather than letting the adapter create-on-init.

Revision ID: 20260609_casbin_rule_table
Revises: 20260609_teachers_to_users
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260609_casbin_rule_table"
down_revision: str | None = "20260609_teachers_to_users"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "casbin_rule",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("ptype", sa.String(length=255), nullable=True),
        sa.Column("v0", sa.String(length=255), nullable=True),
        sa.Column("v1", sa.String(length=255), nullable=True),
        sa.Column("v2", sa.String(length=255), nullable=True),
        sa.Column("v3", sa.String(length=255), nullable=True),
        sa.Column("v4", sa.String(length=255), nullable=True),
        sa.Column("v5", sa.String(length=255), nullable=True),
    )
    # The hot path is "load all rules at boot" + "find rules for a ptype",
    # so a covering index on ptype is the only one that pays off.
    op.create_index("ix_casbin_rule_ptype", "casbin_rule", ["ptype"])


def downgrade() -> None:
    op.drop_index("ix_casbin_rule_ptype", table_name="casbin_rule")
    op.drop_table("casbin_rule")
