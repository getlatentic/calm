"""Carry cited-figure url + caption on source-grounding audit items.

The source-grounding audit rater design surfaces, per item:
generated excerpt + cited reference + **cited figure** + lesson objective +
topic/subtopic + source snippet, side-by-side. The pipeline already carries
``source_excerpt`` (text from the cited record) but not the figure when the
cited record is a ``VisualBlock``. Without the figure the rater can't judge
whether the cited image actually supports the generated excerpt — they only
see its caption.

Adds two nullable ``Text`` columns to ``evaluation_audit_items``:

- ``figure_url`` — the VisualBlock's ``url`` (rewritten to a local
  ``/static/figures/`` path at render time when the host matches the bundled
  textbook CDN).
- ``figure_caption`` — the VisualBlock's ``caption``.

Both are populated only for items whose resolved ``source_record_id`` matches a
visual block in the pack manifest; otherwise they stay NULL and the renderer
falls back to the existing text-only layout.

Revision ID: 20260607_audit_items_figure_columns
Revises: 20260607_index_audit_round1_fk_and_composites
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20260607_audit_items_figure_columns"
down_revision: str | None = "20260607_index_audit_round1_fk_and_composites"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "evaluation_audit_items",
        sa.Column("figure_url", sa.Text(), nullable=True),
    )
    op.add_column(
        "evaluation_audit_items",
        sa.Column("figure_caption", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("evaluation_audit_items", "figure_caption")
    op.drop_column("evaluation_audit_items", "figure_url")
