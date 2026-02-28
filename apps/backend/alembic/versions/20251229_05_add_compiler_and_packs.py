"""add compiler jobs and tutoring packs

Revision ID: 20251229_05
Revises: 20251229_04
Create Date: 2025-12-29
"""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision = "20251229_05"
down_revision = "20251229_04"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "compiler_jobs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("job_id", sa.String(length=64), nullable=False),
        sa.Column(
            "plan_version_id",
            sa.String(length=64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.String(length=16),
            server_default=sa.text("'queued'"),
            nullable=False,
        ),
        sa.Column(
            "attempts",
            sa.Integer(),
            server_default=sa.text("0"),
            nullable=False,
        ),
        sa.Column("pack_id", sa.String(length=64), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("run_metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_compiler_jobs_job_id", "compiler_jobs", ["job_id"], unique=True)
    op.create_index(
        "ix_compiler_jobs_plan_version_id", "compiler_jobs", ["plan_version_id"]
    )

    op.create_table(
        "tutoring_packs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("pack_id", sa.String(length=64), nullable=False),
        sa.Column(
            "plan_version_id",
            sa.String(length=64),
            sa.ForeignKey("plan_versions.version_id"),
            nullable=False,
        ),
        sa.Column("manifest_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("artifact_refs", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_tutoring_packs_pack_id", "tutoring_packs", ["pack_id"], unique=True)
    op.create_index(
        "ix_tutoring_packs_plan_version_id", "tutoring_packs", ["plan_version_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_tutoring_packs_plan_version_id", table_name="tutoring_packs")
    op.drop_index("ix_tutoring_packs_pack_id", table_name="tutoring_packs")
    op.drop_table("tutoring_packs")

    op.drop_index("ix_compiler_jobs_plan_version_id", table_name="compiler_jobs")
    op.drop_index("ix_compiler_jobs_job_id", table_name="compiler_jobs")
    op.drop_table("compiler_jobs")
