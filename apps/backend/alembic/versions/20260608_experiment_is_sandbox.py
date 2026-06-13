"""Mark an experiment as a throwaway sandbox (never counts as real).

A sandbox experiment is a pure dev/demo/test run: it can be generated and
rehearsed like any other, but it must NEVER count toward real reporting — it is
excluded from the investigation rollup and badged "SANDBOX" in the UI. This is
distinct from the per-rating ``synthetic`` flag (which rehearses a *real* study
before human raters): a real study is never sandbox; a sandbox is never real.

Boolean, NOT NULL, server_default false — every existing experiment is a real
study until explicitly marked sandbox.

Revision ID: 20260608_experiment_is_sandbox
Revises: 20260608_drop_ecr_artefact_id
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260608_experiment_is_sandbox"
down_revision: str | None = "20260608_drop_ecr_artefact_id"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "experiments",
        sa.Column(
            "is_sandbox",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )


def downgrade() -> None:
    op.drop_column("experiments", "is_sandbox")
