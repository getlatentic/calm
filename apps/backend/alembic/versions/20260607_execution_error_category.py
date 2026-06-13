"""Carry a structured failure category on experiment executions.

A failed execution stores the raw exception text in ``error_message`` (the
formatted SQLAlchemy/psycopg message — useful for debugging, brittle to
match on). This adds a structured ``error_category`` the worker sets at the
catch site by exception type (``inputs_missing`` / ``persistence`` /
``generation``), so the UI reads a category instead of pattern-matching the
raw string.

Nullable ``String(32)`` — null unless the execution failed. Existing failed
rows stay null (their category is unknown retroactively); the UI falls back
to a generic "failed" message when the category is absent.

Revision ID: 20260607_execution_error_category
Revises: 20260607_audit_items_figure_columns
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260607_execution_error_category"
down_revision: str | None = "20260607_audit_items_figure_columns"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "experiment_executions",
        sa.Column("error_category", sa.String(length=32), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("experiment_executions", "error_category")
