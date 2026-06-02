"""Drop orphaned legacy tables (study_packs, personalization_programs, compiler_jobs).

These predate the spec-pipeline refactor and are no longer mapped by any ORM model —
nothing reads or writes them. They were emptied by the data wipe; this drops the dead
schema. Guarded with IF EXISTS since environments may never have materialised them.

Revision ID: 20260602_drop_legacy_tbls
Revises: 20260602_drop_build_jobs
Create Date: 2026-06-02
"""

from alembic import op

revision = "20260602_drop_legacy_tbls"
down_revision = "20260602_drop_build_jobs"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DROP TABLE IF EXISTS study_packs CASCADE")
    op.execute("DROP TABLE IF EXISTS personalization_programs CASCADE")
    op.execute("DROP TABLE IF EXISTS compiler_jobs CASCADE")


def downgrade() -> None:
    # Orphaned tables with no current model — nothing to faithfully restore.
    pass
