"""Link evaluation_raters to users (Phase E of the RBAC redesign).

Adds a nullable ``user_id`` FK from ``evaluation_raters`` to ``users``. Human
raters log in via a real User row (role='rater'); synthetic judges stay
``user_id IS NULL`` because they have no human identity to attach.

The rater-identity migration to actor-derived auth (rather than ``{rater_id}``
in the URL) lands in the Phase E route sweep.

Revision ID: 20260609_rater_user_link
Revises: 20260609_casbin_rule_table
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20260609_rater_user_link"
down_revision: str | None = "20260609_casbin_rule_table"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "evaluation_raters",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        "ix_evaluation_raters_user_id", "evaluation_raters", ["user_id"], unique=True
    )
    op.create_foreign_key(
        "fk_evaluation_raters_user_id",
        "evaluation_raters",
        "users",
        ["user_id"],
        ["id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_evaluation_raters_user_id", "evaluation_raters", type_="foreignkey"
    )
    op.drop_index("ix_evaluation_raters_user_id", table_name="evaluation_raters")
    op.drop_column("evaluation_raters", "user_id")
