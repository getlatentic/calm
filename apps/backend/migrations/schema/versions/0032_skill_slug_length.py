"""Let a skill's slug hold a plugin's name and the skill's own.

Revision ID: 0032_skill_slug_length
Revises: 0031_content_plugins
Create Date: 2026-09-30
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0032_skill_slug_length"
down_revision = "0031_content_plugins"
branch_labels = None
depends_on = None

_TABLE = "content_skills"


def upgrade() -> None:
    op.alter_column(_TABLE, "slug", existing_type=sa.String(64), type_=sa.String(128))


def downgrade() -> None:
    op.alter_column(_TABLE, "slug", existing_type=sa.String(128), type_=sa.String(64))
