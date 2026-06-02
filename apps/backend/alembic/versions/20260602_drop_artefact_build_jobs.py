"""Drop the legacy artefact_build_jobs table.

The generic build-job pipeline (PostClassReviewPackBuilder + ArtefactBuildJob) has
been retired: per-student packs and experiment H1/H2 artefacts are generated directly
by the spec pipeline, which persists artefacts without any build-job row. A pack's
state is now read off the artefact itself (absent / pending / approved).

The table was only ever created at runtime via metadata.create_all (no migration
created it), so this is a guarded drop with no create() to reverse.

Revision ID: 20260602_drop_build_jobs
Revises: 20260602_investigations
Create Date: 2026-06-02
"""

from alembic import op

revision = "20260602_drop_build_jobs"
down_revision = "20260602_investigations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DROP TABLE IF EXISTS artefact_build_jobs")


def downgrade() -> None:
    # The table was runtime-created (metadata.create_all), never migration-created;
    # there is no authoritative DDL to restore here.
    pass
