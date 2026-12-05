"""Every version of a content item's body is kept: ``content_versions``.

An item made before this keeps its current body as its version: the store records it the first
time the item changes, so no data migration is needed. Downgrading drops the table, and with it
every version but each item's current body.

Revision ID: 0052_content_versions
Revises: 0051_real_school_names_unique
Create Date: 2026-11-21
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

from app.db.coltypes import JSON, UUID

revision = "0052_content_versions"
down_revision = "0051_real_school_names_unique"
branch_labels = None
depends_on = None

_TABLE = "content_versions"


def _has_table() -> bool:
    from app.db.migration_utils import _inspector

    return _TABLE in _inspector().get_table_names()


def upgrade() -> None:
    from app.db.migration_utils import column_collation

    if _has_table():
        return
    op.create_table(
        _TABLE,
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "artefact_id",
            sa.String(64),
            sa.ForeignKey("artefacts.artefact_id", name="fk_content_versions_artefact_id"),
            nullable=False,
        ),
        sa.Column("number", sa.Integer, nullable=False),
        sa.Column("manifest", JSON, nullable=False),
        sa.Column("based_on", sa.Integer, nullable=True),
        sa.Column("chat_id", sa.String(64), nullable=True),
        sa.Column("summary", sa.String(512), nullable=True),
        sa.Column("review", JSON, nullable=True),
        sa.Column("created_by", sa.String(128), nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("artefact_id", "number", name="uq_content_versions_artefact_number"),
        # A foreign key needs the collation of the column it names, which a released table sets.
        mysql_charset="utf8mb4",
        mysql_collate=column_collation("artefacts", "artefact_id"),
    )
    op.create_index("ix_content_versions_artefact_id", _TABLE, ["artefact_id"])
    op.create_index("ix_content_versions_chat_id", _TABLE, ["chat_id"])


def downgrade() -> None:
    if not _has_table():
        return
    op.drop_table(_TABLE)
